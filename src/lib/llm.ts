// The ONE place the app calls Claude. Server-side only.
// Every call: loads a versioned prompt file -> fills variables -> calls the API
// with a JSON schema -> checks the reply with zod -> retries once on failure ->
// writes every attempt to data/runlog.jsonl.
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { loadPrompt, render } from "./prompts";
import { appendRunLog, newId } from "./store";
import type { Session } from "./schemas";
import { mockResponse } from "./mock";

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from .env.local

/** DEMO MODE: no API key (or MOCK_AI=true) -> scripted answers from mock.ts, flagged in the log.
 *  Temperature is not set anywhere: it stays fixed at the API default for this prototype. */
export const MOCK = process.env.MOCK_AI === "true" || !process.env.ANTHROPIC_API_KEY;
export const MODEL = MOCK ? "demo-mode" : process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

type Effort = "low" | "medium" | "high";

interface CallArgs<T extends z.ZodType> {
  /** The caller saves the session afterwards; we record the prompt version on it. */
  session: Session;
  stage: string; // e.g. "intake", "generation"
  promptId: string;
  vars: Record<string, string>;
  schema: T;
  effort?: Effort;
  /** Extra checks beyond the schema. Return an error message, or null if OK. */
  check?: (data: z.infer<T>) => string | null;
  /** Extra facts to record in the run log about a successful reply (never rejects it). */
  annotate?: (data: z.infer<T>) => Record<string, unknown>;
}

export class LLMError extends Error {}

export async function callClaude<T extends z.ZodType>(args: CallArgs<T>): Promise<z.infer<T>> {
  const prompt = loadPrompt(args.promptId);
  const system = render(prompt.system, args.vars);
  const user = render(prompt.user, args.vars);
  const effort: Effort = args.effort ?? "medium";

  const jsonSchema = z.toJSONSchema(args.schema) as Record<string, unknown>;
  delete jsonSchema["$schema"];

  let feedback = "";
  let lastError = "";

  for (let attempt = 1; attempt <= 2; attempt++) {
    const userText = feedback ? `${user}\n\n${feedback}` : user;
    const started = Date.now();
    const logEntry: Record<string, unknown> = {
      id: newId("call"),
      timestamp: new Date().toISOString(),
      session_id: args.session.id,
      stage: args.stage,
      condition: args.session.condition,
      prompt_id: prompt.id,
      prompt_version: prompt.version,
      prompt_file: prompt.file,
      model: MODEL,
      mock: MOCK,
      effort,
      attempt,
      variables: args.vars,
      system,
      user: userText,
    };

    let data: z.infer<T> | null = null;
    let apiFailed = false; // connection/auth/API errors: the SDK already retried, so we don't
    try {
      const res = MOCK
        ? {
            model: "demo-mode",
            stop_reason: "end_turn",
            text: JSON.stringify(await mockResponse(prompt.id, args.vars)),
            usage: { input_tokens: 0, output_tokens: 0 },
          }
        : await callApi(system, userText, effort, jsonSchema);
      const text = res.text;
      Object.assign(logEntry, {
        served_by_model: res.model,
        stop_reason: res.stop_reason,
        output_raw: text,
        usage: res.usage,
        latency_ms: Date.now() - started,
      });

      if (res.stop_reason === "refusal") {
        lastError = "The model declined this request.";
      } else if (res.stop_reason === "max_tokens") {
        lastError = "The reply was cut off (max_tokens).";
      } else {
        const parsed = args.schema.safeParse(JSON.parse(text));
        if (!parsed.success) {
          lastError = `Schema check failed: ${parsed.error.message}`;
        } else {
          const checkError = args.check?.(parsed.data) ?? null;
          if (checkError) lastError = checkError;
          else {
            data = parsed.data;
            if (args.annotate) logEntry.checks = args.annotate(parsed.data);
          }
        }
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      if (err instanceof SyntaxError) lastError = `Reply was not valid JSON: ${lastError}`;
      else apiFailed = true;
      logEntry.latency_ms = Date.now() - started;
    }

    logEntry.ok = data !== null;
    if (data === null) logEntry.error = lastError;
    await appendRunLog(logEntry);

    if (data !== null) {
      args.session.prompt_versions_used[prompt.id] = prompt.version;
      return data;
    }
    if (apiFailed) break;
    feedback = `IMPORTANT: your previous answer was rejected: ${lastError}. Fix this and answer again.`;
  }

  if (/authentication|api key|apiKey/i.test(lastError)) {
    throw new LLMError(
      "No working Anthropic API key. Add ANTHROPIC_API_KEY to .env.local and restart the dev server.",
    );
  }
  throw new LLMError(`The AI step "${args.stage}" failed. Details are in the run log. (${lastError})`);
}

async function callApi(system: string, userText: string, effort: Effort, schema: Record<string, unknown>) {
  const res = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    system,
    messages: [{ role: "user", content: userText }],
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
