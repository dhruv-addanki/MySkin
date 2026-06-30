import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { InsightDraft } from "../lib/insightRules";

describe("OpenAI insight summary refinement", () => {
  it("falls back to the original deterministic draft when OpenAI is not configured", async () => {
    process.env.DATABASE_URL ??= "postgresql://test:test@localhost:5432/test";
    const [{ config }, { refineInsightDraftWithOpenAI }] = await Promise.all([import("../lib/config"), import("./insightSummary")]);
    const originalKey = config.openaiApiKey;
    config.openaiApiKey = "";
    try {
      const draft: InsightDraft = {
        insightType: "guided_tracking",
        title: "Keep symptoms and photos paired",
        summary: "Pairing photos with check-ins makes future associations stronger.",
        evidenceJson: { photoCount: 1, checkInCount: 1 },
        evidenceType: "user_history",
        medicalSourceIds: [],
        confidence: "low",
        safetyCategory: "tracking",
        relatedPhotoIds: [],
        relatedCheckInIds: []
      };

      const refined = await refineInsightDraftWithOpenAI(draft);

      assert.deepEqual(refined, draft);
    } finally {
      config.openaiApiKey = originalKey;
    }
  });
});
