import assert from "node:assert/strict";
import { describe, it } from "node:test";

process.env.DATABASE_URL ??= "postgresql://test:test@localhost:5432/test";

describe("photo metadata validation", () => {
  it("accepts guided capture quality metadata updates", async () => {
    const { metadataSchema } = await import("./photos");
    const parsed = metadataSchema.parse({
      lightingQuality: "good",
      blurQuality: "acceptable",
      angleQuality: "poor",
      userNote: "Retake next time in brighter light",
      symptomItchScore: 6,
      symptomDrynessScore: null
    });

    assert.equal(parsed.angleQuality, "poor");
    assert.equal(parsed.userNote, "Retake next time in brighter light");
    assert.equal(parsed.symptomItchScore, 6);
    assert.equal(parsed.symptomDrynessScore, null);
  });

  it("rejects unsupported photo quality values", async () => {
    const { metadataSchema } = await import("./photos");
    assert.equal(metadataSchema.safeParse({ lightingQuality: "bright" }).success, false);
    assert.equal(metadataSchema.safeParse({ symptomItchScore: 11 }).success, false);
  });

  it("accepts supported comparison request types", async () => {
    const { comparisonRequestSchema } = await import("./photos");

    assert.equal(comparisonRequestSchema.parse({}).comparisonType, "previous_photo");
    assert.equal(comparisonRequestSchema.parse({ comparisonType: "baseline_photo" }).comparisonType, "baseline_photo");
    assert.equal(comparisonRequestSchema.parse({ comparisonType: "similar_flare" }).comparisonType, "similar_flare");
    assert.equal(comparisonRequestSchema.parse({ comparisonType: "product_change", productId: "product_123" }).productId, "product_123");
    assert.equal(comparisonRequestSchema.parse({ comparisonType: "routine_change", routineId: "routine_123" }).routineId, "routine_123");
    assert.equal(
      comparisonRequestSchema.parse({ comparisonType: "manual_reference", comparisonPhotoEntryId: "photo_123" }).comparisonPhotoEntryId,
      "photo_123"
    );
  });

  it("rejects unsupported comparison request types", async () => {
    const { comparisonRequestSchema } = await import("./photos");
    assert.equal(comparisonRequestSchema.safeParse({ comparisonType: "diagnostic_match" }).success, false);
  });

  it("summarizes baseline and selected-reference comparisons distinctly", async () => {
    const { summarizePhotoComparison } = await import("./photos");
    const current = {
      id: "current",
      skinZone: { name: "Neck" },
      aiObservation: {
        id: "obs_current",
        drynessLevel: "moderate",
        textureLevel: "mild",
        discolorationLevel: "mild",
        inflammationColorChangeLevel: "moderate",
        excoriationSignsLevel: "none",
        lichenifiedTextureLevel: "none",
        imageQuality: "good"
      }
    };
    const reference = {
      id: "reference",
      skinZone: { name: "Neck" },
      aiObservation: {
        id: "obs_reference",
        drynessLevel: "mild",
        textureLevel: "mild",
        discolorationLevel: "mild",
        inflammationColorChangeLevel: "mild",
        excoriationSignsLevel: "none",
        lichenifiedTextureLevel: "none",
        imageQuality: "good"
      }
    };

    const baseline = summarizePhotoComparison(current as any, reference as any, "baseline_photo");
    const manual = summarizePhotoComparison(current as any, reference as any, "manual_reference");
    const product = summarizePhotoComparison(current as any, reference as any, "product_change");
    const routine = summarizePhotoComparison(current as any, reference as any, "routine_change");

    assert.match(baseline.summary, /baseline photo/);
    assert.match(manual.summary, /selected reference photo/);
    assert.match(product.summary, /product change/);
    assert.match(routine.summary, /routine log/);
    assert.equal((baseline.visualChangeJson as any).comparisonType, "baseline_photo");
  });

  it("scores similar flare photos from symptom and visual observations", async () => {
    const { photoSimilarityScore } = await import("./photos");
    const current = {
      symptomItchScore: 8,
      symptomDrynessScore: 6,
      symptomInflammationScore: 7,
      symptomPainBurningScore: 5,
      aiObservation: {
        drynessLevel: "moderate",
        inflammationColorChangeLevel: "moderate",
        excoriationSignsLevel: "mild",
        affectedAreaSize: "medium"
      }
    };
    const closePrior = {
      symptomItchScore: 7,
      symptomDrynessScore: 6,
      symptomInflammationScore: 7,
      symptomPainBurningScore: 4,
      aiObservation: {
        drynessLevel: "moderate",
        inflammationColorChangeLevel: "moderate",
        excoriationSignsLevel: "mild",
        affectedAreaSize: "medium"
      }
    };
    const distantPrior = {
      symptomItchScore: 1,
      symptomDrynessScore: 2,
      symptomInflammationScore: 1,
      symptomPainBurningScore: 0,
      aiObservation: {
        drynessLevel: "none",
        inflammationColorChangeLevel: "none",
        excoriationSignsLevel: "none",
        affectedAreaSize: "small"
      }
    };

    assert.equal(photoSimilarityScore(current as any, closePrior as any)! < photoSimilarityScore(current as any, distantPrior as any)!, true);
  });
});
