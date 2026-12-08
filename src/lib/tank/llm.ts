// The ONE place the Deep Tank journey calls a model. Server-side only.
// Three lanes: Claude (Anthropic SDK), GPT (OpenAI API) and an open-weight model (any
// OpenAI-compatible server; by default a local Ollama, so nothing leaves the machine).
// Every call: loads a versioned prompt file -> fills variables -> calls the model with a JSON
// schema -> checks the reply with zod -> retries once with the error as feedback -> writes
// every attempt (prompt, model, output, timing) to the run log.
// Keys are read from environment variables here and nowhere else. They are never returned.
//
// The Claude lane can connect in two ways:
//   1. ANTHROPIC_API_KEY (the Anthropic SDK), or
//   2. CLAUDE_LANE=cli: the `claude` command-line tool already signed in on this machine
//      (`claude auth login`). No key is stored; calls count against that Claude plan.
import "server-only";
import { execFile, spawn } from "node:child_process";
import os from "node:os";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { loadPrompt, render } from "../prompts";
import { appendRunLog, newId } from "../store";
import { PROVIDERS, providerInfo, type ProviderId, type ProviderStatus, type TankSession } from "./types";

export class TankLLMError extends Error {}

type Effort = "low" | "medium" | "high";

const env = (k: string) => process.env[k]?.trim() || "";
const FORCED_DEMO = () => env("MOCK_AI") === "true";

const CLAUDE_VIA_CLI = () => env("CLAUDE_LANE").toLowerCase() === "cli";
const CLAUDE_BIN = () => env("CLAUDE_CLI_PATH") || "claude";

// If OPENAI_MODEL is not set, the GPT lane asks the API which of these it has and uses the first.
const GPT_PREFERENCE = ["gpt-6.2-astra", "gpt-6-astra", "gpt-6.2-sol", "gpt-5.6-sol", "gpt-5.2", "gpt-5.1", "gpt-5"];
const OPEN_DEFAULT = "llama3.1:8b";

/** Where each lane points. Model ids are configurable; see .env.local.example. */
function lane(id: ProviderId) {
  if (id === "claude") {
    if (CLAUDE_VIA_CLI()) return { model: env("CLAUDE_CLI_MODEL") || "sonnet", base: "", key: "" };
    return { model: env("ANTHROPIC_MODEL") || "claude-opus-5-5", base: "", key: env("ANTHROPIC_API_KEY") };
  }
  if (id === "gpt") return { model: env("OPENAI_MODEL") || gptPick?.model || GPT_PREFERENCE[0], base: (env("OPENAI_BASE_URL") || "https://api.openai.com/v1").replace(/\/$/, ""), key: env("OPENAI_API_KEY") };
  return { model: env("OPENWEIGHT_MODEL") || openPick || OPEN_DEFAULT, base: (env("OPENWEIGHT_BASE_URL") || "http://127.0.0.1:11434/v1").replace(/\/$/, ""), key: env("OPENWEIGHT_API_KEY") };
}

// ---------- which lanes are connected ----------

const listModels = async (base: string, key: string) => {
  const res = await fetch(`${base}/models`, { headers: key ? { Authorization: `Bearer ${key}` } : undefined, signal: AbortSignal.timeout(2500), cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  return (((await res.json()) as { data?: { id: string }[] }).data ?? []).map((m) => m.id);
};

let probe: { at: number; base: string; model: string; live: boolean; note: string } | null = null;
let openPick = ""; // a local model chosen because OPENWEIGHT_MODEL is not set and the default is not installed

/** The open-weight lane is live when its server answers and has the model. Checked at most every 15 s. */
async function openWeightState(): Promise<{ live: boolean; note: string }> {
  const { base, key } = lane("open");
  const wanted = env("OPENWEIGHT_MODEL") || OPEN_DEFAULT;
  if (wanted.toLowerCase() === "off") return { live: false, note: "Switched off (OPENWEIGHT_MODEL=off)." };
  if (probe && probe.base === base && probe.model === wanted && Date.now() - probe.at < 15_000) return probe;
  let live = false;
  let note: string;
  try {
    const ids = await listModels(base, key);
    const host = new URL(base).host;
    live = ids.includes(wanted) || ids.includes(`${wanted}:latest`);
    openPick = "";
    if (!live && !env("OPENWEIGHT_MODEL")) {
      // The default is not installed: use any model that runs on this machine (not a ":cloud" relay).
      const local = ids.find((m) => !/:cloud$|embed/i.test(m));
      if (local) {
        openPick = local;
        live = true;
      }
    }
    note = live ? `Connected: ${openPick || wanted} on ${host}.` : `The server at ${host} does not have "${wanted}". Pull it, or set OPENWEIGHT_MODEL.`;
  } catch {
    note = key ? "The open-weight server did not answer. Check OPENWEIGHT_BASE_URL." : "No local open-weight server found. Start Ollama, or set OPENWEIGHT_BASE_URL and OPENWEIGHT_API_KEY.";
  }
  probe = { at: Date.now(), base, model: wanted, live, note };
  return probe;
}

let gptPick: { at: number; model: string; note: string } | null = null;

/** With a key but no OPENAI_MODEL, ask the API which preferred model this account has. Checked every 10 minutes. */
async function gptState(): Promise<{ live: boolean; note: string }> {
  const key = env("OPENAI_API_KEY");
  if (!key) return { live: false, note: "Not connected. Add OPENAI_API_KEY to .env.local and restart." };
  if (env("OPENAI_MODEL")) return { live: true, note: `Connected: ${env("OPENAI_MODEL")}.` };
  if (gptPick && Date.now() - gptPick.at < 600_000) return { live: true, note: gptPick.note };
  const base = (env("OPENAI_BASE_URL") || "https://api.openai.com/v1").replace(/\/$/, "");
  try {
    const ids = await listModels(base, key);
    const found = GPT_PREFERENCE.find((m) => ids.includes(m));
    gptPick = { at: Date.now(), model: found ?? GPT_PREFERENCE[0], note: found ? `Connected: ${found} (chosen automatically; set OPENAI_MODEL to change).` : `Connected, but none of the usual models were found. Set OPENAI_MODEL in .env.local.` };
  } catch (e) {
    const code = (e as Error).message;
    if (code === "401" || code === "403") return { live: false, note: "OpenAI rejected the key. Check OPENAI_API_KEY in .env.local." };
    gptPick = { at: Date.now(), model: GPT_PREFERENCE[0], note: `Key set; could not list models, so using ${GPT_PREFERENCE[0]}. Set OPENAI_MODEL to choose.` };
  }
  return { live: true, note: gptPick.note };
}

// The nested-session guard variables must not leak into the CLI we start.
const cliEnv = () => {
  const e = { ...process.env };
  delete e.CLAUDECODE;
  delete e.CLAUDE_CODE_ENTRYPOINT;
  return e;
};

let cliProbe: { at: number; live: boolean; note: string } | null = null;

/** CLAUDE_LANE=cli: is the `claude` command installed and signed in? Checked at most once a minute. */
async function claudeCliState(): Promise<{ live: boolean; note: string }> {
  if (cliProbe && Date.now() - cliProbe.at < 60_000) return cliProbe;
  const out = await new Promise<{ ok: boolean; text: string }>((resolve) =>
    execFile(CLAUDE_BIN(), ["auth", "status"], { env: cliEnv(), timeout: 8000 }, (err, stdout) => resolve({ ok: !err, text: String(stdout) })),
  );
  let loggedIn = false;
  try {
    loggedIn = !!(JSON.parse(out.text) as { loggedIn?: boolean }).loggedIn; // only this flag is read; nothing else is kept
  } catch {
    /* not installed, or an unexpected reply */
  }
  cliProbe = {
    at: Date.now(),
    live: loggedIn,
    note: loggedIn
      ? `Connected through the Claude sign-in on this machine (model: ${lane("claude").model}). Calls count against that Claude plan.`
      : out.ok
        ? "CLAUDE_LANE=cli is set, but the claude command is not signed in. Run `claude auth login` in a terminal."
        : "CLAUDE_LANE=cli is set, but the claude command was not found. Install Claude Code, or set CLAUDE_CLI_PATH.",
  };
  return cliProbe;
}

/** One entry per lane. Safe to send to the browser: no keys, only whether one is set. */
export async function providerStatuses(): Promise<ProviderStatus[]> {
  const forced = FORCED_DEMO();
  const [open, gpt, cli] = await Promise.all([openWeightState(), gptState(), CLAUDE_VIA_CLI() ? claudeCliState() : null]);
  return PROVIDERS.map((p) => {
    const { model, key } = lane(p.id);
    const state =
      p.id === "open"
        ? open
        : p.id === "gpt"
          ? gpt
          : cli ?? {
              live: !!key,
              note: key ? `Connected: ${model}.` : "Not connected. Add ANTHROPIC_API_KEY to .env.local, or set CLAUDE_LANE=cli to use the Claude sign-in on this machine, then restart.",
            };
    return { id: p.id, label: p.label, model, live: state.live && !forced, note: forced ? "Demo mode is forced (MOCK_AI=true)." : state.note };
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

/** CLAUDE_LANE=cli: one headless call through the signed-in `claude` command, with no tools and a JSON schema. */
function askClaudeCLI(model: string, system: string, user: string, schema: Record<string, unknown>): Promise<RawReply> {
  return new Promise((resolve, reject) => {
    const args = ["-p", "--output-format", "json", "--model", model, "--tools", "", "--no-session-persistence", "--system-prompt", system, "--json-schema", JSON.stringify(schema)];
    // Run from the temp folder so the CLI does not pick up this project's own instructions.
    const child = spawn(CLAUDE_BIN(), args, { env: cliEnv(), cwd: os.tmpdir(), stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    let err = "";
    const timer = setTimeout(() => child.kill(), 240_000);
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(new Error(`could not start the claude command (${e.message})`));
    });
    child.on("close", () => {
      clearTimeout(timer);
      try {
        const j = JSON.parse(out) as { is_error?: boolean; result?: string; structured_output?: unknown; usage?: { input_tokens?: number; output_tokens?: number }; modelUsage?: Record<string, unknown> };
        if (j.is_error) return reject(new Error(String(j.result ?? "the claude command reported an error").slice(0, 300)));
        const models = Object.keys(j.modelUsage ?? {});
        resolve({
          model: models.find((m) => !/haiku/.test(m)) ?? models[0] ?? model,
          stop_reason: "end_turn",
          text: j.structured_output !== undefined && j.structured_output !== null ? JSON.stringify(j.structured_output) : (j.result ?? ""),
          usage: { input_tokens: j.usage?.input_tokens ?? 0, output_tokens: j.usage?.output_tokens ?? 0 },
        });
      } catch {
        reject(new Error(`the claude command did not return a result. ${(err || out).trim().slice(0, 300)}`));
      }
    });
    child.stdin.end(user);
  });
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
  const demo = a.mode === "demo" || FORCED_DEMO();

  if (!demo) {
    const status = (await providerStatuses()).find((p) => p.id === a.provider)!;
    if (!status.live) throw new TankLLMError(`${info.label} is not connected. ${status.note}`);
  }
  const cfg = lane(a.provider); // read after the check above, which resolves any automatic model choice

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
        reply = CLAUDE_VIA_CLI() ? await askClaudeCLI(cfg.model, system, userText, schema) : await askClaude(cfg.model, system, userText, effort, schema);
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
