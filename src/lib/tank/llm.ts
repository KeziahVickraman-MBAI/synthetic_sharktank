// The ONE place the Deep Tank journey calls a model. Server-side only.
// Three lanes: Claude (Anthropic SDK), GPT (OpenAI API) and an open-weight model (any
// OpenAI-compatible server; by default a local Ollama, so nothing leaves the machine).
// Every call: loads a versioned prompt file -> fills variables -> calls the model with a JSON
// schema -> checks the reply with zod -> retries once with the error as feedback -> writes
// every attempt (prompt, model, output, timing) to the run log.
// Keys are read from environment variables here and nowhere else. They are never returned.
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { loadPrompt, render } from "../prompts";
import { appendRunLog, newId } from "../store";
import { PROVIDERS, providerInfo, type ProviderId, type ProviderStatus, type TankSession } from "./types";

export class TankLLMError extends Error {}

type Effort = "low" | "medium" | "high";

const env = (k: string) => process.env[k]?.trim() || "";
const FORCED_DEMO = () => env("MOCK_AI") === "true";

/** Where each lane points. Model ids are configurable; see .env.local.example. */
function lane(id: ProviderId) {
  if (id === "claude") return { model: env("ANTHROPIC_MODEL") || "claude-opus-5-5", base: "", key: env("ANTHROPIC_API_KEY") };
  if (id === "gpt") return { model: env("OPENAI_MODEL") || "gpt-6.2-astra", base: (env("OPENAI_BASE_URL") || "https://api.openai.com/v1").replace(/\/$/, ""), key: env("OPENAI_API_KEY") };
  return { model: env("OPENWEIGHT_MODEL") || "llama3.1:8b", base: (env("OPENWEIGHT_BASE_URL") || "http://127.0.0.1:11434/v1").replace(/\/$/, ""), key: env("OPENWEIGHT_API_KEY") };
}

// ---------- which lanes are connected ----------

let probe: { at: number; base: string; model: string; live: boolean; note: string } | null = null;

/** The open-weight lane is live when its server answers and has the model. Checked at most every 15 s. */
async function openWeightState(): Promise<{ live: boolean; note: string }> {
  const { model, base, key } = lane("open");
  if (model.toLowerCase() === "off") return { live: false, note: "Switched off (OPENWEIGHT_MODEL=off)." };
  if (probe && probe.base === base && probe.model === model && Date.now() - probe.at < 15_000) return probe;
  let live = false;
  let note: string;
  try {
    const res = await fetch(`${base}/models`, { headers: key ? { Authorization: `Bearer ${key}` } : undefined, signal: AbortSignal.timeout(1500), cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    const ids = (((await res.json()) as { data?: { id: string }[] }).data ?? []).map((m) => m.id);
    live = ids.includes(model) || ids.includes(`${model}:latest`);
    note = live ? `Connected: ${model} on ${new URL(base).host}.` : `The server at ${new URL(base).host} does not have "${model}". Pull it, or set OPENWEIGHT_MODEL.`;
  } catch {
    note = key ? "The open-weight server did not answer. Check OPENWEIGHT_BASE_URL." : "No local open-weight server found. Start Ollama, or set OPENWEIGHT_BASE_URL and OPENWEIGHT_API_KEY.";
  }
  probe = { at: Date.now(), base, model, live, note };
  return probe;
}

/** One entry per lane. Safe to send to the browser: no keys, only whether one is set. */
export async function providerStatuses(): Promise<ProviderStatus[]> {
  const forced = FORCED_DEMO();
  const open = await openWeightState();
  return PROVIDERS.map((p) => {
    const { model, key } = lane(p.id);
    if (p.id === "open") return { id: p.id, label: p.label, model, live: open.live && !forced, note: forced ? "Demo mode is forced (MOCK_AI=true)." : open.note };
    const keyName = p.id === "claude" ? "ANTHROPIC_API_KEY" : "OPENAI_API_KEY";
    return {
      id: p.id,
      label: p.label,
      model,
      live: !!key && !forced,
      note: forced ? "Demo mode is forced (MOCK_AI=true)." : key ? `Connected: ${model}.` : `Not connected. Add ${keyName} to .env.local and restart.`,
    };
  });
}

export async function liveProviders(): Promise<ProviderId[]> {
  return (await providerStatuses()).filter((p) => p.live).map((p) => p.id);
}

/**
 * The lane to use for a single-model job (cards, personas, CAD, Sharks).
 * Demo sessions always get the first preference (the call is scripted anyway).
 */
export async function pickProvider(mode: TankSession["mode"], prefer: ProviderId[] = ["claude", "gpt", "open"]): Promise<ProviderId> {
  if (mode === "demo") return prefer[0];
  const live = await liveProviders();
  const pick = prefer.find((p) => live.includes(p));
  if (!pick) throw new TankLLMError("No model is connected. Add an API key to .env.local (or start a local open-weight server) and restart, or run the scripted example.");
  return pick;
}

// ---------- the call ----------

export interface CallArgs<T extends z.ZodType> {
  sessionId: string;
  mode: TankSession["mode"]; // "demo" always returns demo()
  provider: ProviderId;
  stage: string; // label in the run log, e.g. "generate:platform"
  promptId: string;
  vars: Record<string, string>;
  schema: T;
  effort?: Effort;
  /** Extra checks beyond the schema. Return an error message (fed back to the model), or null if fine. */
  check?: (data: z.infer<T>) => string | null;
  /** The scripted answer for demo sessions. Must match the schema. */
  demo: () => z.infer<T> | Promise<z.infer<T>>;
  /** Extra facts for the run log, e.g. { set: "baseline" }. */
  meta?: Record<string, unknown>;
}

export interface CallResult<D> {
  data: D;
  model: string; // the model that actually answered ("demo" in demo mode)
  demo: boolean;
  prompt_version: string;
  latency_ms: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** JSON Schema that every lane accepts: only type, enum, description, properties, required, items. */
export function cleanSchema(schema: z.ZodType): Record<string, unknown> {
  const DROP = new Set(["$schema", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf", "minLength", "maxLength", "pattern", "format", "default", "minItems", "maxItems"]);
  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk);
    if (!node || typeof node !== "object") return node;
    return Object.fromEntries(
      Object.entries(node as Record<string, unknown>)
        .filter(([k]) => !DROP.has(k))
        .map(([k, v]) => [k, walk(v)]),
    );
  };
  return walk(z.toJSONSchema(schema)) as Record<string, unknown>;
}

/** Small models sometimes wrap JSON in a code fence or add a sentence around it. */
function extractJSON(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(trimmed);
  } catch {
    const from = trimmed.indexOf("{");
    const to = trimmed.lastIndexOf("}");
    if (from >= 0 && to > from) return JSON.parse(trimmed.slice(from, to + 1));
    throw new SyntaxError("no JSON object found in the reply");
  }
}

interface RawReply {
  model: string;
  stop_reason: string | null;
  text: string;
  usage: { input_tokens: number; output_tokens: number };
}

let anthropic: Anthropic | null = null;

async function askClaude(model: string, system: string, user: string, effort: Effort, schema: Record<string, unknown>): Promise<RawReply> {
  anthropic ??= new Anthropic(); // reads ANTHROPIC_API_KEY from the environment
  const res = await anthropic.beta.messages.create({
    model,
    max_tokens: 16000,
    system,
    messages: [{ role: "user", content: user }],
    output_config: { effort, format: { type: "json_schema", schema } },
    // If the model declines for policy reasons, the API retries on a fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });
  return {
    model: res.model,
    stop_reason: res.stop_reason,
    text: res.content.map((b) => (b.type === "text" ? b.text : "")).join(""),
    usage: { input_tokens: res.usage.input_tokens, output_tokens: res.usage.output_tokens },
  };
}

/** GPT and open-weight models: the OpenAI Chat Completions protocol with a JSON schema. */
async function askOpenAICompatible(cfg: { base: string; key: string; model: string }, system: string, user: string, schema: Record<string, unknown>, timeoutMs: number): Promise<RawReply> {
  const post = (body: object) =>
    fetch(`${cfg.base}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(cfg.key ? { Authorization: `Bearer ${cfg.key}` } : {}) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  const messages = [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
  let res = await post({ model: cfg.model, messages, response_format: { type: "json_schema", json_schema: { name: "reply", strict: true, schema } } });
  if (res.status === 400 || res.status === 422) {
    // Some servers do not accept a schema: fall back to plain JSON mode with the schema in the prompt.
    const withSchema = [{ role: "system", content: `${system}\n\nReply with ONE JSON object that matches this JSON Schema exactly:\n${JSON.stringify(schema)}` }, messages[1]];
    res = await post({ model: cfg.model, messages: withSchema, response_format: { type: "json_object" } });
  }
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    throw new Error(`${res.status} from ${new URL(cfg.base).host}: ${detail}`);
  }
  const j = (await res.json()) as { model?: string; choices?: { finish_reason?: string; message?: { content?: string; refusal?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } };
  const choice = j.choices?.[0];
  return {
    model: j.model ?? cfg.model,
    stop_reason: choice?.message?.refusal ? "refusal" : choice?.finish_reason === "length" ? "max_tokens" : (choice?.finish_reason ?? null),
    text: choice?.message?.content ?? "",
    usage: { input_tokens: j.usage?.prompt_tokens ?? 0, output_tokens: j.usage?.completion_tokens ?? 0 },
  };
}

export async function callModel<T extends z.ZodType>(a: CallArgs<T>): Promise<CallResult<z.infer<T>>> {
  const prompt = loadPrompt(a.promptId);
  const system = render(prompt.system, a.vars);
  const user = render(prompt.user, a.vars);
  const effort: Effort = a.effort ?? "medium";
  const info = providerInfo(a.provider);
  const cfg = lane(a.provider);
  const demo = a.mode === "demo" || FORCED_DEMO();

  if (!demo) {
    const status = (await providerStatuses()).find((p) => p.id === a.provider)!;
    if (!status.live) throw new TankLLMError(`${info.label} is not connected. ${status.note}`);
  }

  const schema = cleanSchema(a.schema);
  let feedback = "";
  let lastError = "";

  for (let attempt = 1; attempt <= 2; attempt++) {
    const userText = feedback ? `${user}\n\n${feedback}` : user;
    const started = Date.now();
    const logEntry: Record<string, unknown> = {
      id: newId("call"),
      timestamp: new Date().toISOString(),
      app: "tank",
      session_id: a.sessionId,
      stage: a.stage,
      provider: a.provider,
      prompt_id: prompt.id,
      prompt_version: prompt.version,
      prompt_file: prompt.file,
      model: demo ? "demo" : cfg.model,
      mock: demo,
      effort,
      attempt,
      variables: a.vars,
      system,
      user: userText,
      ...(a.meta ? { meta: a.meta } : {}),
    };

    let data: z.infer<T> | null = null;
    let failedToReach = false; // connection, auth or server errors: retrying the same call will not help
    try {
      let reply: RawReply;
      if (demo) {
        await sleep(350 + Math.random() * 500); // long enough for the loading state to be seen
        reply = { model: "demo", stop_reason: "end_turn", text: JSON.stringify(await a.demo()), usage: { input_tokens: 0, output_tokens: 0 } };
      } else if (a.provider === "claude") {
        reply = await askClaude(cfg.model, system, userText, effort, schema);
      } else {
        reply = await askOpenAICompatible(cfg, system, userText, schema, a.provider === "open" ? 300_000 : 180_000);
      }
      Object.assign(logEntry, { served_by_model: reply.model, stop_reason: reply.stop_reason, output_raw: reply.text, usage: reply.usage, latency_ms: Date.now() - started });

      if (reply.stop_reason === "refusal") lastError = "The model declined this request.";
      else if (reply.stop_reason === "max_tokens") lastError = "The reply was cut off before it finished.";
      else {
        const parsed = a.schema.safeParse(extractJSON(reply.text));
        if (!parsed.success) lastError = `The reply did not match the required shape: ${parsed.error.issues.slice(0, 4).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`;
        else {
          const problem = a.check?.(parsed.data) ?? null;
          if (problem) lastError = problem;
          else data = parsed.data;
        }
      }
      if (data !== null) {
        logEntry.ok = true;
        await appendRunLog(logEntry);
        return { data, model: reply.model, demo, prompt_version: prompt.version, latency_ms: Date.now() - started };
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      if (err instanceof SyntaxError) lastError = `The reply was not valid JSON (${lastError}).`;
      else failedToReach = true;
      logEntry.latency_ms = Date.now() - started;
    }

    logEntry.ok = false;
    logEntry.error = lastError;
    await appendRunLog(logEntry);
    if (failedToReach || demo) break;
    feedback = `IMPORTANT: your previous answer was rejected: ${lastError} Fix this and answer again with the complete JSON.`;
  }

  if (/authentication|api key|apikey|401|invalid x-api-key/i.test(lastError)) {
    throw new TankLLMError(`${info.label} rejected the API key. Check the key in .env.local and restart the server.`);
  }
  throw new TankLLMError(`${info.label} could not finish "${a.stage}". ${lastError} Full details are in the run log.`);
}
