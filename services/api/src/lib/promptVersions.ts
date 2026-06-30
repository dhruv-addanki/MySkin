import crypto from "node:crypto";

export interface PromptVersionSpec {
  promptKey: string;
  version: string;
  purpose: string;
  promptText: string;
}

export const PHOTO_OBSERVATION_PROMPT: PromptVersionSpec = {
  promptKey: "photo_observation",
  version: "v1",
  purpose: "EASI-inspired visual observation for personal longitudinal tracking.",
  promptText:
    "You are supporting a personal eczema tracking app. Do not diagnose, prescribe, identify disease, or give treatment instructions. " +
    "Describe visible features only for longitudinal personal comparison. Return strict JSON with keys: drynessLevel, textureLevel, discolorationLevel, " +
    "inflammationColorChangeLevel, excoriationSignsLevel, lichenifiedTextureLevel, affectedAreaSize, imageQuality, summary, confidence, safetyFlag. " +
    "Allowed levels are none, mild, moderate, severe, unknown. affectedAreaSize: small, medium, large, unknown. confidence: low, medium, high. " +
    "Skin zone: {{skinZoneName}}. User note: {{userNote}}."
};

export const INSIGHT_GENERATION_PROMPT: PromptVersionSpec = {
  promptKey: "insight_generation",
  version: "v1",
  purpose: "Rules-based longitudinal insight generation with conservative evidence thresholds.",
  promptText:
    "Generate structured insight cards only from user history, medical-source-backed education, and conservative safety rules. " +
    "Use association language, avoid diagnosis or treatment instructions, preserve evidence type and confidence, and suppress weak repeats after user feedback."
};

export const MEDICAL_COPY_SAFETY_PROMPT: PromptVersionSpec = {
  promptKey: "medical_copy_safety_filter",
  version: "v1",
  purpose: "Medical-adjacent copy safety filter for diagnosis and treatment-directive phrasing.",
  promptText:
    "Block or reframe diagnosis claims, prescription instructions, medication dose changes, emergency reassurance, and treatment/cure claims. " +
    "Rewrite unsafe copy into personal tracking, education, or clinician-discussion language."
};

export const REPORT_SUMMARY_PROMPT: PromptVersionSpec = {
  promptKey: "report_summary",
  version: "v1",
  purpose: "Clinician-prep report summarization rules for user-entered facts, adapted measures, and source-backed context.",
  promptText:
    "Summarize selected user history for clinician discussion. Distinguish user-entered facts, photo-derived observations, adapted measure summaries, " +
    "guideline-backed education, and questions for the clinician. Do not diagnose, prescribe, or imply official POEM/EASI scoring unless exact scoring is implemented."
};

export const PROMPT_VERSION_SPECS = [
  PHOTO_OBSERVATION_PROMPT,
  INSIGHT_GENERATION_PROMPT,
  MEDICAL_COPY_SAFETY_PROMPT,
  REPORT_SUMMARY_PROMPT
] as const;

export function promptHash(spec: PromptVersionSpec) {
  return crypto.createHash("sha256").update(spec.promptText).digest("hex");
}

export function promptTrace(spec: PromptVersionSpec) {
  return {
    promptKey: spec.promptKey,
    promptVersion: spec.version,
    promptHash: promptHash(spec)
  };
}

export function photoObservationPromptText(skinZoneName: string, userNote?: string | null) {
  return PHOTO_OBSERVATION_PROMPT.promptText.replace("{{skinZoneName}}", skinZoneName).replace("{{userNote}}", userNote ?? "none");
}
