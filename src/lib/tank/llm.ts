// The ONE place the Deep Tank journey calls a model. Server-side only.
// Three lanes: Claude (Anthropic SDK), GLM (Z.ai) and Kimi (Moonshot). GLM and Kimi are both
// called through the Hugging Face router with HF_TOKEN (config/tank/openModels.ts).
// GPT (OpenAI, OPENAI_API_KEY) can also be called, but it is NOT an idea lane: it answers the
// "Ask an AI yourself" comparison on the Ideas chart (askServer.ts).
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
import { HF_ROUTER, OPEN_MODELS, isOpenModel, openModelInfo, openTries, temperatureFor, type OpenModelId } from "../../../config/tank/openModels";
import { loadPrompt, render } from "../prompts";
import { appendRunLog, newId } from "../store";
import { PROVIDERS, providerInfo, type AskModelId, type AskModelStatus, type ProviderId, type ProviderStatus, type TankSession } from "./types";

export class TankLLMError extends Error {}

type Effort = "low" | "medium" | "high";

const env = (k: string) => process.env[k]?.trim() || "";
const FORCED_DEMO = () => env("MOCK_AI") === "true";

const CLAUDE_VIA_CLI = () => env("CLAUDE_LANE").toLowerCase() === "cli";
const CLAUDE_BIN = () => env("CLAUDE_CLI_PATH") || "claude";

/** The Hugging Face model id for the GLM or Kimi lane: its environment variable, else the checked fallback. */
export const openModelId = (m: OpenModelId) => env(openModelInfo(m).envVar) || openModelInfo(m).fallback;
const hfBase = () => (env("HF_BASE_URL") || HF_ROUTER).replace(/\/$/, "");
/** The GLM and Kimi lanes point at a server on this computer (it answers one request at a time), not a cloud router. */
export const openLaneIsLocal = () => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(hfBase());

/** OpenAI (GPT): the model id, configurable because OpenAI renames its models often. */
export const GPT_DEFAULT_MODEL = "gpt-6.2-astra";
const openaiBase = () => (env("OPENAI_BASE_URL") || "https://api.openai.com/v1").replace(/\/$/, "");
const gptLane = () => ({ model: env("OPENAI_MODEL") || GPT_DEFAULT_MODEL, base: openaiBase(), key: env("OPENAI_API_KEY") });

/** Where each lane points. Model ids are configurable; see .env.local.example. */
function lane(id: AskModelId | ProviderId) {
  if (id === "gpt") return gptLane();
  if (id === "claude") {
    if (CLAUDE_VIA_CLI()) return { model: env("CLAUDE_CLI_MODEL") || "sonnet", base: "", key: "" };
    return { model: env("ANTHROPIC_MODEL") || "claude-opus-5-5", base: "", key: env("ANTHROPIC_API_KEY") };
  }
  if (!isOpenModel(id)) return { model: String(id), base: "", key: "" }; // a lane from an older session ("gpt"): never called
  return { model: openModelId(id), base: hfBase(), key: env("HF_TOKEN") };
}

// ---------- which lanes are connected ----------

const listModels = async (base: string, key: string, timeoutMs = 2500) => {
  const res = await fetch(`${base}/models`, { headers: key ? { Authorization: `Bearer ${key}` } : undefined, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  return (((await res.json()) as { data?: { id: string }[] }).data ?? []).map((m) => m.id);
};

export interface OpenModelState {
  id: OpenModelId;
  label: string;
  model: string; // the Hugging Face model id that would be called
  live: boolean;
  note: string;
}

let hfProbe: { at: number; key: string; ids: string[] | null; error: string | null } | null = null;

/** Which models the Hugging Face router serves for this token. Checked at most every 10 minutes. */
async function hfServed(key: string): Promise<{ ids: string[] | null; error: string | null }> {
  if (hfProbe && hfProbe.key === key && Date.now() - hfProbe.at < 600_000) return hfProbe;
  let ids: string[] | null = null;
  let error: string | null = null;
  try {
    ids = await listModels(hfBase(), key, 8000); // the router lists ~100 models and can take a few seconds
  } catch (e) {
    error = (e as Error).message;
  }
  hfProbe = { at: Date.now(), key, ids, error };
  return hfProbe;
}

/** GLM and Kimi: each is live when HF_TOKEN is set and the router lists its model (or could not be asked). */
export async function openModelStates(): Promise<OpenModelState[]> {
  const key = env("HF_TOKEN");
  const served = key ? await hfServed(key) : null;
  return OPEN_MODELS.map((m) => {
    const model = openModelId(m.id);
    const base = { id: m.id, label: m.label, model };
    if (!key) return { ...base, live: false, note: "Not connected. Add HF_TOKEN to .env.local and restart." };
    if (served?.error === "401" || served?.error === "403") return { ...base, live: false, note: "Hugging Face rejected HF_TOKEN. It needs the “Make calls to Inference Providers” permission." };
    if (served?.ids && !served.ids.includes(model)) return { ...base, live: false, note: `No Inference Provider on the Hugging Face router serves ${model}. Set ${m.envVar} to a model that one does.` };
    return { ...base, live: true, note: served?.ids ? `Connected: ${model} through the Hugging Face router.` : `HF_TOKEN set; the router could not be asked which models it serves, so ${model} is assumed.` };
  });
}

let gptProbe: { at: number; key: string; ids: string[] | null; error: string | null } | null = null;

/** GPT: live when OPENAI_API_KEY is set and OpenAI lists the model (or could not be asked). Checked at most every 10 minutes. */
export async function gptStatus(): Promise<AskModelStatus> {
  const { model, base, key } = gptLane();
  const out = (live: boolean, note: string): AskModelStatus => ({ id: "gpt", label: "GPT", model, live: live && !FORCED_DEMO(), note: FORCED_DEMO() ? "Demo mode is forced (MOCK_AI=true)." : note });
  if (!key) return out(false, "Not connected. Add OPENAI_API_KEY to the server's environment and restart.");
  if (!gptProbe || gptProbe.key !== key || Date.now() - gptProbe.at > 600_000) {
    let ids: string[] | null = null;
    let error: string | null = null;
    try {
      ids = await listModels(base, key, 8000);
    } catch (e) {
      error = (e as Error).message;
    }
    gptProbe = { at: Date.now(), key, ids, error };
  }
  if (gptProbe.error === "401" || gptProbe.error === "403") return out(false, "OpenAI rejected OPENAI_API_KEY. Check the key.");
  if (gptProbe.ids && !gptProbe.ids.includes(model)) {
    const gpts = gptProbe.ids.filter((m) => /^gpt-/.test(m)).sort().slice(-3);
    return out(false, `OpenAI does not offer ${model} to this key. Set OPENAI_MODEL to one it does${gpts.length ? `, e.g. ${gpts.join(", ")}` : ""}.`);
  }
  return out(true, gptProbe.ids ? `Connected: ${model}.` : `OPENAI_API_KEY set; OpenAI could not be asked which models it offers, so ${model} is assumed.`);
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
  const [openModels, cli] = await Promise.all([openModelStates(), CLAUDE_VIA_CLI() ? claudeCliState() : null]);
  return PROVIDERS.map((p) => {
    const { model, key } = lane(p.id);
    const state =
      p.id === "claude"
        ? (cli ?? {
            live: !!key,
            note: key ? `Connected: ${model}.` : "Not connected. Add ANTHROPIC_API_KEY to .env.local, or set CLAUDE_LANE=cli to use the Claude sign-in on this machine, then restart.",
          })
        : openModels.find((m) => m.id === p.id)!;
    const status: ProviderStatus = { id: p.id, label: p.label, model, live: state.live && !forced, note: forced ? "Demo mode is forced (MOCK_AI=true)." : state.note };
    return status;
  });
}

export async function liveProviders(): Promise<ProviderId[]> {
  return (await providerStatuses()).filter((p) => p.live).map((p) => p.id);
}

/**
 * The lane to use for a single-model job (cards, personas, CAD, Sharks).
 * Demo sessions always get the first preference (the call is scripted anyway).
 */
export async function pickProvider(mode: TankSession["mode"], prefer: ProviderId[] = ["claude", "glm", "kimi"]): Promise<ProviderId> {
  if (mode === "demo") return prefer[0];
  const live = await liveProviders();
  const pick = prefer.find((p) => live.includes(p));
  if (!pick) throw new TankLLMError("No model is connected. Add an API key to .env.local (ANTHROPIC_API_KEY or HF_TOKEN) and restart, or run the scripted example.");
  return pick;
}

// ---------- the call ----------

export interface CallArgs<T extends z.ZodType> {
  sessionId: string;
  mode: TankSession["mode"]; // "demo" always returns demo()
  /** An idea lane, or "gpt" (only for the ask-an-AI comparison). */
  provider: AskModelId | ProviderId;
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
  /** GLM and Kimi lanes only. Unset = from the stage: about 1.0 for ideas, 0.3 for the Sharks (config/tank/openModels.ts). */
  temperature?: number;
  /**
   * Finish by this time (epoch ms), so a request stays inside the server's time limit. Each attempt
   * is cut off at the deadline, and no attempt (not even the retry) starts with less than
   * MIN_ATTEMPT_MS left; the call then fails with a TankLLMError the caller can fall back from.
   */
  deadline?: number;
  /** No attempt starts with less than this left before the deadline. Default MIN_ATTEMPT_MS. */
  minAttemptMs?: number;
  maxAttempts?: 1 | 2;
}

/** No attempt starts with less than this much time before its deadline. */
export const MIN_ATTEMPT_MS = 20_000;
/** A call with no deadline of its own still ends inside the routes' 300-second limit, retry included. */
export const DEFAULT_CALL_MS = 270_000;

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

/** OpenAI's strict JSON Schema mode wants every object closed and every property required. */
export function strictSchema(schema: Record<string, unknown>): Record<string, unknown> {
  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk);
    if (!node || typeof node !== "object") return node;
    const o = Object.fromEntries(Object.entries(node as Record<string, unknown>).map(([k, v]) => [k, walk(v)]));
    if (o.type === "object" && o.properties && typeof o.properties === "object") {
      o.additionalProperties = false;
      o.required = Object.keys(o.properties as object);
    }
    return o;
  };
  return walk(schema) as Record<string, unknown>;
}

/** Small models sometimes wrap JSON in a code fence or add a sentence around it. */
function extractJSON(text: string): unknown {
  // Some providers put an open-weight model's thinking in the reply itself, inside <think> tags.
  const answer = text.replace(/<think>[\s\S]*?(<\/think>|$)/gi, "");
  const trimmed = answer.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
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
  usage: { input_tokens: number; output_tokens: number; reasoning_tokens?: number };
  /** GLM and Kimi lanes: the no-thinking fields the provider accepted ({} = none), for the run log. */
  sent?: Record<string, unknown>;
}

let anthropic: Anthropic | null = null;

async function askClaude(model: string, system: string, user: string, effort: Effort, schema: Record<string, unknown>, timeoutMs: number): Promise<RawReply> {
  anthropic ??= new Anthropic(); // reads ANTHROPIC_API_KEY from the environment
  const res = await anthropic.beta.messages.create(
    {
    model,
    max_tokens: 16000,
    system,
    messages: [{ role: "user", content: user }],
    output_config: { effort, format: { type: "json_schema", schema } },
    // If the model declines for policy reasons, the API retries on a fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    },
    // One attempt per call: callModel decides about retrying, within its deadline.
    { timeout: timeoutMs, maxRetries: 0 },
  );
  return {
    model: res.model,
    stop_reason: res.stop_reason,
    text: res.content.map((b) => (b.type === "text" ? b.text : "")).join(""),
    usage: { input_tokens: res.usage.input_tokens, output_tokens: res.usage.output_tokens },
  };
}

/** CLAUDE_LANE=cli: one headless call through the signed-in `claude` command, with no tools and a JSON schema. */
function askClaudeCLI(model: string, system: string, user: string, schema: Record<string, unknown>, timeoutMs = 240_000): Promise<RawReply> {
  return new Promise((resolve, reject) => {
    const args = ["-p", "--output-format", "json", "--model", model, "--tools", "", "--no-session-persistence", "--system-prompt", system, "--json-schema", JSON.stringify(schema)];
    // Run from the temp folder so the CLI does not pick up this project's own instructions.
    const child = spawn(CLAUDE_BIN(), args, { env: cliEnv(), cwd: os.tmpdir(), stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    let err = "";
    const timer = setTimeout(() => child.kill(), timeoutMs);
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

// Which try (see openTries) each server and model last accepted, so later quick calls start there
// instead of being refused again. Reset when the server restarts.
const acceptedTry = new Map<string, number>();

/**
 * GLM and Kimi through the Hugging Face router: the OpenAI-compatible Chat Completions protocol
 * with a JSON schema. `quick` (effort "low") asks the model to answer without thinking first.
 */
async function askOpenAICompatible(cfg: { base: string; key: string; model: string }, system: string, user: string, schema: Record<string, unknown>, timeoutMs: number, temperature: number | null = null, quick = false): Promise<RawReply> {
  const until = Date.now() + timeoutMs; // every request below, refused ones included, ends by then
  const post = (body: object) =>
    fetch(`${cfg.base}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(cfg.key ? { Authorization: `Bearer ${cfg.key}` } : {}) },
      body: JSON.stringify(temperature === null ? body : { ...body, temperature }),
      signal: AbortSignal.timeout(Math.max(1, until - Date.now())),
      cache: "no-store",
    });
  // Exactly ONE system message (it carries the persona and every rule): some open-weight chat
  // templates reject a second one. The fallback below adds the schema to that same message.
  const messages = [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
  const withSchema = [{ role: "system", content: `${system}\n\nReply with ONE JSON object that matches this JSON Schema exactly:\n${JSON.stringify(schema)}` }, messages[1]];
  const tries = openTries(quick);
  const cacheKey = `${cfg.base}|${cfg.model}`;
  let res: Response | null = null;
  let sent: Record<string, unknown> = {};
  for (let t = quick ? (acceptedTry.get(cacheKey) ?? 0) : 0; t < tries.length; t++) {
    sent = tries[t];
    res = await post({ model: cfg.model, messages, response_format: { type: "json_schema", json_schema: { name: "reply", strict: true, schema } }, ...sent });
    // Some servers do not accept a schema: fall back to plain JSON mode with the schema in the prompt.
    if (res.status === 400 || res.status === 422) res = await post({ model: cfg.model, messages: withSchema, response_format: { type: "json_object" }, ...sent });
    // Refused both ways: if this try sent no-thinking fields, the server may not know them; try the next.
    if ((res.status === 400 || res.status === 422) && t < tries.length - 1) continue;
    if (quick && res.ok) acceptedTry.set(cacheKey, t);
    break;
  }
  if (!res || !res.ok) {
    const detail = res ? (await res.text()).slice(0, 300) : "no request was sent";
    throw new Error(`${res?.status ?? "No reply"} from ${new URL(cfg.base).host}: ${detail}`);
  }
  const j = (await res.json()) as {
    model?: string;
    choices?: { finish_reason?: string; message?: { content?: string; refusal?: string } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number; completion_tokens_details?: { reasoning_tokens?: number } };
  };
  const choice = j.choices?.[0];
  const reasoning = j.usage?.completion_tokens_details?.reasoning_tokens;
  return {
    model: j.model ?? cfg.model,
    stop_reason: choice?.message?.refusal ? "refusal" : choice?.finish_reason === "length" ? "max_tokens" : (choice?.finish_reason ?? null),
    text: choice?.message?.content ?? "",
    usage: { input_tokens: j.usage?.prompt_tokens ?? 0, output_tokens: j.usage?.completion_tokens ?? 0, ...(reasoning !== undefined ? { reasoning_tokens: reasoning } : {}) },
    ...(quick ? { sent } : {}),
  };
}

export async function callModel<T extends z.ZodType>(a: CallArgs<T>): Promise<CallResult<z.infer<T>>> {
  const prompt = loadPrompt(a.promptId);
  const system = render(prompt.system, a.vars);
  const user = render(prompt.user, a.vars);
  const effort: Effort = a.effort ?? "medium";
  const info = providerInfo(a.provider);
  const demo = a.mode === "demo" || FORCED_DEMO();

  // GLM and Kimi (the Hugging Face lanes): how hot. Claude keeps its own defaults.
  const isOpen = isOpenModel(a.provider);
  const temperature = isOpen ? (a.temperature ?? temperatureFor(a.stage)) : null;
  const label = a.provider === "gpt" ? "GPT" : info.label;

  if (!demo) {
    const status: AskModelStatus | ProviderStatus | undefined = a.provider === "gpt" ? await gptStatus() : (await providerStatuses()).find((p) => p.id === a.provider);
    if (!status) throw new TankLLMError(`${label} is not a model lane in this version of the app. Choose Claude, GLM or Kimi.`);
    if (!status.live) throw new TankLLMError(`${label} is not connected. ${status.note}`);
  }
  const cfg = lane(a.provider);

  const schema = cleanSchema(a.schema);
  const deadline = a.deadline ?? Date.now() + DEFAULT_CALL_MS;
  let feedback = "";
  let lastError = "";

  for (let attempt = 1; attempt <= (a.maxAttempts ?? 2); attempt++) {
    const left = deadline - Date.now();
    if (!demo && left < (a.minAttemptMs ?? MIN_ATTEMPT_MS)) {
      lastError = attempt === 1 ? "There was not enough time left to ask the model." : `${lastError} There was no time left to try again.`;
      break;
    }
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
      ...(isOpen ? { hf_model_id: cfg.model, temperature } : {}),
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
        const ms = Math.min(240_000, left);
        reply = CLAUDE_VIA_CLI() ? await askClaudeCLI(cfg.model, system, userText, schema, ms) : await askClaude(cfg.model, system, userText, effort, schema, ms);
      } else if (a.provider === "gpt") {
        // OpenAI: the same Chat Completions protocol. Its newer models only accept their own temperature.
        reply = await askOpenAICompatible(cfg, system, userText, strictSchema(schema), Math.min(240_000, left), null, false);
      } else {
        // A quick job (the Sharks): answer straight away, no thinking pass.
        reply = await askOpenAICompatible(cfg, system, userText, schema, Math.min(300_000, left), temperature, effort === "low");
      }
      Object.assign(logEntry, { served_by_model: reply.model, stop_reason: reply.stop_reason, output_raw: reply.text, usage: reply.usage, latency_ms: Date.now() - started, ...(reply.sent ? { no_thinking: reply.sent } : {}) });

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
    throw new TankLLMError(`${label} rejected the ${isOpen ? "HF_TOKEN" : a.provider === "gpt" ? "OPENAI_API_KEY" : "API key"}. Check it in the server's environment and restart.`);
  }
  throw new TankLLMError(`${label} could not finish "${a.stage}". ${lastError} Full details are in the run log.`);
}
