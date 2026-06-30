import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { moisturizerConsistencyInsight, routineAssociationInsight, safetyEscalationInsight } from "./insightRules";

function checkIn(id: string, day: string, itchScore: number, drynessScore = itchScore, inflammationScore = itchScore) {
  return {
    id,
    loggedAt: new Date(`${day}T12:00:00.000Z`),
    itchScore,
    drynessScore,
    inflammationScore
  };
}

describe("insight rules", () => {
  it("creates a routine association only after enough routine and non-routine symptom logs", () => {
    const insight = routineAssociationInsight(
      [
        checkIn("routine-1", "2026-06-01", 3),
        checkIn("routine-2", "2026-06-02", 4),
        checkIn("routine-3", "2026-06-03", 3),
        checkIn("other-1", "2026-06-04", 7),
        checkIn("other-2", "2026-06-05", 8),
        checkIn("other-3", "2026-06-06", 7)
      ],
      [
        { completedAt: new Date("2026-06-01T20:00:00.000Z"), routine: { name: "Night routine" } },
        { completedAt: new Date("2026-06-02T20:00:00.000Z"), routine: { name: "Night routine" } },
        { completedAt: new Date("2026-06-03T20:00:00.000Z"), routine: { name: "Night routine" } }
      ]
    );

    assert.equal(insight?.insightType, "routine_association");
    assert.equal(insight?.title, "Symptoms are lower on logged routine days");
    assert.equal(insight?.confidence, "low");
    assert.equal(insight?.relatedCheckInIds.length, 6);
  });

  it("does not create routine association insights from sparse data", () => {
    const insight = routineAssociationInsight(
      [checkIn("routine-1", "2026-06-01", 3), checkIn("other-1", "2026-06-02", 8)],
      [{ completedAt: new Date("2026-06-01T20:00:00.000Z"), routine: { name: "Night routine" } }]
    );

    assert.equal(insight, null);
  });

  it("creates a source-backed moisturizer logging insight when logging is sparse", () => {
    const insight = moisturizerConsistencyInsight(
      [{ id: "product-1", name: "Daily moisturizer", productType: "moisturizer" }],
      [{ productId: "product-1", usedAt: new Date("2026-06-28T20:00:00.000Z"), product: { id: "product-1", name: "Daily moisturizer", productType: "moisturizer" } }],
      [{ id: "source-1", sourceName: "Atopic Dermatitis Clinical Guideline", organization: "American Academy of Dermatology", relevantAppAreas: ["routine_tracking"] }],
      new Date("2026-06-29T12:00:00.000Z")
    );

    assert.equal(insight?.evidenceType, "clinical_guideline");
    assert.deepEqual(insight?.medicalSourceIds, ["source-1"]);
    assert.equal(insight?.summary.includes("not a personalized treatment instruction"), false);
    assert.equal((insight?.evidenceJson as any).sourceUse.includes("not a personalized treatment instruction"), true);
  });

  it("creates a source-backed clinician discussion prompt from user-reported safety context", () => {
    const insight = safetyEscalationInsight(
      [
        {
          ...checkIn("safety-1", "2026-06-29", 7),
          eyeAreaInvolved: true,
          feverOrSystemicSymptoms: true,
          infectionLikeDescription: "User noticed crusting near the eyelid"
        }
      ],
      [
        {
          id: "source-safety",
          sourceName: "Atopic eczema recommendations",
          organization: "NICE",
          relevantAppAreas: ["safety_escalation"]
        }
      ]
    );

    assert.equal(insight?.evidenceType, "safety_escalation");
    assert.equal(insight?.safetyCategory, "clinician_discussion");
    assert.deepEqual(insight?.medicalSourceIds, ["source-safety"]);
    assert.equal(insight?.summary.includes("not diagnosing the cause"), true);
    assert.equal(insight?.summary.includes("infected"), false);
  });
});
