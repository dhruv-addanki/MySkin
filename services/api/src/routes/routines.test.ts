import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { completionSchema, routineSchema } from "./routines";

describe("routine payload validation", () => {
  it("accepts user-defined routine steps with product, zone, frequency, and clinician note", () => {
    const parsed = routineSchema.parse({
      name: "Night routine",
      routineType: "night",
      reminderEnabled: true,
      reminderTime: "20:00",
      steps: [
        {
          productId: "product_123",
          actionLabel: "Apply barrier cream",
          skinZoneId: "zone_123",
          frequency: "Nightly",
          clinicianInstructionNote: "User-entered clinician instruction",
          sortOrder: 0
        }
      ]
    });

    assert.equal(parsed.steps[0].frequency, "Nightly");
    assert.equal(parsed.steps[0].clinicianInstructionNote, "User-entered clinician instruction");
  });

  it("accepts ordered multi-step routines", () => {
    const parsed = routineSchema.parse({
      name: "Morning routine",
      routineType: "morning",
      reminderEnabled: false,
      steps: [
        {
          actionLabel: "Apply moisturizer",
          skinZoneId: "zone_hands",
          frequency: "Daily",
          sortOrder: 0
        },
        {
          productId: "product_123",
          actionLabel: "Apply prescribed topical as directed",
          skinZoneId: "zone_elbows",
          clinicianInstructionNote: "User-entered prescription instructions",
          sortOrder: 1
        }
      ]
    });

    assert.equal(parsed.steps.length, 2);
    assert.equal(parsed.steps[1].sortOrder, 1);
    assert.equal(parsed.steps[1].clinicianInstructionNote, "User-entered prescription instructions");
  });

  it("accepts skipped routine steps for adherence tracking", () => {
    const parsed = completionSchema.parse({
      routineId: "routine_123",
      completedAt: "2026-06-29T12:00:00.000Z",
      note: "Skipped cleanser",
      stepCompletions: [{ routineStepId: "step_123", completed: false, skippedReason: "Skin felt irritated" }]
    });

    assert.equal(parsed.stepCompletions[0].completed, false);
    assert.equal(parsed.stepCompletions[0].skippedReason, "Skin felt irritated");
  });

  it("accepts optional completion notes and timestamps", () => {
    const parsed = completionSchema.parse({
      routineId: "routine_123",
      completedAt: "2026-06-30T12:00:00.000Z",
      note: "Skipped cleanser, moisturizer completed",
      stepCompletions: [
        { routineStepId: "step_1", completed: true },
        { routineStepId: "step_2", completed: false, skippedReason: "Skin felt irritated" }
      ]
    });

    assert.equal(parsed.note, "Skipped cleanser, moisturizer completed");
    assert.equal(parsed.stepCompletions.length, 2);
  });
});
