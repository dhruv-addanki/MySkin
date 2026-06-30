import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildReportDerivedSections, reportIncludes, reportSchema, reportSummaryPromptTrace } from "./reports";

describe("report payload validation", () => {
  it("accepts selected date range, zones, and included sections", () => {
    const parsed = reportSchema.parse({
      startDate: "2026-06-01T12:00:00.000Z",
      endDate: "2026-06-29T12:00:00.000Z",
      includedZoneIds: ["zone_face"],
      includedSections: ["products", "routines"]
    });

    assert.deepEqual(parsed.includedZoneIds, ["zone_face"]);
    assert.deepEqual(parsed.includedSections, ["products", "routines"]);
  });

  it("honors empty included sections as all sections for older reports", () => {
    assert.equal(reportIncludes({ includedSections: [] }, "photos"), true);
    assert.equal(reportIncludes({ includedSections: ["products"] }, "photos"), false);
    assert.equal(reportIncludes({ includedSections: ["products"] }, "products"), true);
  });

  it("stamps report summaries with prompt version metadata", () => {
    const trace = reportSummaryPromptTrace();

    assert.equal(trace.promptKey, "report_summary");
    assert.equal(trace.promptVersion, "v1");
    assert.match(trace.promptHash, /^[a-f0-9]{64}$/);
  });

  it("builds clinician-prep derived report sections from user history", () => {
    const zone = { id: "zone_face", name: "Face", bodyRegion: "Face" };
    const product = { id: "product_rx", name: "Topical cream", productType: "prescription_topical", prescription: true };
    const derived = buildReportDerivedSections({
      user: {
        name: "Test User",
        ageRange: "25-34",
        skinToneDescription: "User described skin tone",
        eczemaHistorySummary: "Recurring face flare",
        clinicianDiagnosisStatus: "Diagnosed by clinician"
      },
      skinZones: [zone],
      photos: [
        {
          aiObservation: {
            drynessLevel: "moderate",
            inflammationColorChangeLevel: "mild",
            excoriationSignsLevel: "none",
            affectedAreaSize: "small",
            imageQuality: "acceptable"
          }
        }
      ],
      checkIns: [
        {
          id: "check_1",
          loggedAt: "2026-06-01T12:00:00.000Z",
          zones: [{ skinZone: zone }],
          itchScore: 8,
          drynessScore: 7,
          inflammationScore: 6,
          painBurningScore: 5,
          scratchingTouchingScore: 8,
          sleepImpact: true,
          bleedingLevel: "mild",
          weepingOozingLevel: "none",
          crackingLevel: "moderate",
          flakingLevel: "mild",
          eyeAreaInvolved: true,
          rapidSpreading: false,
          feverOrSystemicSymptoms: false,
          crustingLevel: "moderate",
          infectionLikeDescription: "Crusting near eyelid",
          freeformNote: "Worst day"
        },
        { id: "check_2", loggedAt: "2026-06-02T12:00:00.000Z", zones: [{ skinZone: zone }], itchScore: 2, drynessScore: 3, inflammationScore: 2 },
        { id: "check_3", loggedAt: "2026-06-03T12:00:00.000Z", zones: [{ skinZone: zone }], itchScore: 4, drynessScore: 4, inflammationScore: 3 },
        { id: "check_4", loggedAt: "2026-06-04T12:00:00.000Z", zones: [{ skinZone: zone }], itchScore: 6, drynessScore: 6, inflammationScore: 4 }
      ],
      products: [product],
      productUsageLogs: [{ productId: product.id, product, skinZone: zone, usedAt: "2026-06-04T12:00:00.000Z", amount: "thin layer" }],
      routineCompletions: [
        {
          id: "completion_1",
          completedAt: "2026-06-04T12:00:00.000Z",
          note: "Skipped cleanser",
          routine: { name: "Night routine" },
          stepCompletions: [
            {
              completed: true,
              routineStep: { actionLabel: "Apply moisturizer", sortOrder: 0, product, skinZone: zone }
            },
            {
              completed: false,
              skippedReason: "Skin felt irritated",
              routineStep: { actionLabel: "Use cleanser", sortOrder: 1, product: null, skinZone: zone }
            }
          ]
        }
      ],
      insights: [{ insightType: "trigger_association", title: "Sweat shows up", summary: "Association only.", confidence: "low", evidenceType: "user_history" }]
    });

    assert.equal(derived.userSummary.clinicianDiagnosisStatus, "Diagnosed by clinician");
    assert.equal(derived.activeZones[0].name, "Face");
    assert.equal(derived.worstFlareDays[0].id, "check_1");
    assert.equal(derived.poemInspiredWeeklySummary?.sleepImpactLogs, 1);
    assert.equal(derived.visualObservationSummary?.observationCount, 1);
    assert.equal(derived.triggerAssociations.length, 1);
    assert.equal(derived.prescribedTopicalUsage[0].amount, "thin layer");
    assert.equal(derived.routineCompletionSummaries[0].completedStepCount, 1);
    assert.equal(derived.routineCompletionSummaries[0].skippedSteps[0].skippedReason, "Skin felt irritated");
    assert.equal(derived.clinicianDiscussionContext.length, 1);
    assert.equal(derived.clinicianDiscussionContext[0].reasons.includes("eye-area involvement"), true);
    assert.equal(derived.questionsForDermatologist.length > 0, true);
  });
});
