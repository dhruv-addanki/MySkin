import OpenAI from "openai";
import type { InsightDraft } from "../lib/insightRules";
import { config } from "../lib/config";
import { INSIGHT_GENERATION_PROMPT } from "../lib/promptVersions";
import { sanitizeMedicalCopy } from "../lib/safety";

function insightSummaryPrompt(draft: InsightDraft) {
  return [
    INSIGHT_GENERATION_PROMPT.promptText,
    "Rewrite only the summary for a personal skin-tracking insight card.",
    "Keep the same evidence, confidence, and meaning. Do not add new medical facts, diagnoses, causes, treatment instructions, or urgency claims.",
    "Return strict JSON with one key: summary.",
    JSON.stringify({
      title: draft.title,
      summary: draft.summary,
      evidenceType: draft.evidenceType,
      confidence: draft.confidence,
      safetyCategory: draft.safetyCategory,
      evidenceJson: draft.evidenceJson
    })
  ].join("\n");
}

export async function refineInsightDraftWithOpenAI(draft: InsightDraft): Promise<InsightDraft> {
  if (!config.openaiApiKey) return draft;

  try {
    const client = new OpenAI({ apiKey: config.openaiApiKey });
    const response = await client.responses.create({
      model: config.openaiModel,
      input: [
        {
          role: "user",
          content: [{ type: "input_text", text: insightSummaryPrompt(draft) }]
        }
      ]
    });
    const parsed = JSON.parse(response.output_text);
    const summary = sanitizeMedicalCopy(String(parsed.summary ?? draft.summary));
    return { ...draft, summary };
  } catch {
    return draft;
  }
}
