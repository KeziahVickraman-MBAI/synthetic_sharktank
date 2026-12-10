// The open-weight lane: two models, both called through the Hugging Face router
// (https://router.huggingface.co/v1, OpenAI-compatible, authenticated with HF_TOKEN).
// The model ids live in environment variables (HF_MODEL_GLM, HF_MODEL_KIMI) so they can be moved
// to a newer release without a code change. The fallbacks below were checked on 2026-12-09 on each
// model's Hugging Face page: both are served by several Inference Providers for chat ("conversational").
// Pure data: safe on the server, in the browser and in tests.

export const OPEN_MODEL_IDS = ["glm", "kimi"] as const;
export type OpenModelId = (typeof OPEN_MODEL_IDS)[number];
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
/** The session's choice, or the default. */
export const openModelOf = (s: { open_model?: OpenModelId | null } | null | undefined): OpenModelId => (isOpenModel(s?.open_model) ? s!.open_model! : DEFAULT_OPEN_MODEL);

export const HF_ROUTER = "https://router.huggingface.co/v1";

/** Sampling temperature for the open-weight lane: high for ideas (spread), low for the Sharks (steady judging). */
export const TEMPERATURE = { ideas: 1.0, sharks: 0.3 } as const;

/** The temperature a call gets from its run-log stage, when the caller does not set one. Null = the model's own default. */
export function temperatureFor(stage: string): number | null {
  if (/^panel[:]/.test(stage)) return TEMPERATURE.sharks;
  if (/^(ideas|generate|tree|compare)[:]/.test(stage)) return TEMPERATURE.ideas;
  return null;
}
