// The two Hugging Face lanes, GLM (Z.ai) and Kimi (Moonshot): each is its own model lane, both
// called through the Hugging Face router (https://router.huggingface.co/v1, OpenAI-compatible,
// authenticated with HF_TOKEN).
// The model ids live in environment variables (HF_MODEL_GLM, HF_MODEL_KIMI) so they can be moved
// to a newer release without a code change. The fallbacks below were checked on 2026-12-09 on each
// model's Hugging Face page: both are served by several Inference Providers for chat ("conversational").
// Pure data: safe on the server, in the browser and in tests.

export const OPEN_MODEL_IDS = ["glm", "kimi"] as const;
export type OpenModelId = (typeof OPEN_MODEL_IDS)[number];
/** Sessions saved when GLM and Kimi shared one "open" lane: an idea with no recorded model was GLM's. */
export const DEFAULT_OPEN_MODEL: OpenModelId = "glm";

export interface OpenModel {
  id: OpenModelId;
  label: string; // "GLM"
  vendor: string; // "Z.ai"
  envVar: string; // where its Hugging Face model id is set
  fallback: string; // used when envVar is not set
}

export const OPEN_MODELS: readonly OpenModel[] = [
  { id: "glm", label: "GLM", vendor: "Z.ai", envVar: "HF_MODEL_GLM", fallback: "zai-org/GLM-5.3" },
  { id: "kimi", label: "Kimi", vendor: "Moonshot", envVar: "HF_MODEL_KIMI", fallback: "moonshotai/Kimi-K3" },
];

export const isOpenModel = (v: unknown): v is OpenModelId => typeof v === "string" && (OPEN_MODEL_IDS as readonly string[]).includes(v);
export const openModelInfo = (id: OpenModelId) => OPEN_MODELS.find((m) => m.id === id)!;

export const HF_ROUTER = "https://router.huggingface.co/v1";

/** Sampling temperature for the GLM and Kimi lanes: high for ideas (spread), low for the Sharks (steady judging). */
export const TEMPERATURE = { ideas: 1.0, sharks: 0.3 } as const;

/**
 * Quick jobs (the Sharks' scorecards and the panel's recommendation, which ask for effort "low")
 * tell the model to answer straight away, without a thinking pass first: GLM and Kimi otherwise
 * reason for a long time before they write, and the panel has 45 seconds in all. Providers name
 * the switch differently, so a try carries one family of names; a provider that rejects a try
 * (400 or 422) gets the next one, and the last try sends none, as before. Any other call sends none.
 */
export const NO_THINKING_TRIES: readonly Record<string, unknown>[] = [
  // Z.ai and Moonshot's own APIs, plus the chat-template switch of vLLM and SGLang servers.
  { thinking: { type: "disabled" }, chat_template_kwargs: { enable_thinking: false, thinking: false } },
  // A server that accepts only the chat-template switch.
  { chat_template_kwargs: { enable_thinking: false, thinking: false } },
  // A server that accepts only OpenAI's name for it.
  { reasoning_effort: "low" },
  {},
];
/** The extra request fields each try sends, in order: the no-thinking switches for a quick job, otherwise none. */
export const openTries = (quick: boolean): readonly Record<string, unknown>[] => (quick ? NO_THINKING_TRIES : [{}]);

/** The temperature a call gets from its run-log stage, when the caller does not set one. Null = the model's own default. */
export function temperatureFor(stage: string): number | null {
  if (/^panel[:]/.test(stage)) return TEMPERATURE.sharks;
  if (/^(ideas|generate|tree|compare)[:]/.test(stage)) return TEMPERATURE.ideas;
  return null;
}
