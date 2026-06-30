import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildTimeline } from "./mappers";

describe("timeline mapper", () => {
  it("keeps routine completion zone context and skipped-step summary", () => {
    const items = buildTimeline(
      [],
      [],
      [],
      [],
      [
        {
          id: "completion-1",
          completedAt: new Date("2026-06-30T20:00:00.000Z"),
          note: null,
          routine: {
            name: "Night routine",
            steps: [
              { id: "step-1", skinZoneId: "zone-neck", sortOrder: 0 },
              { id: "step-2", skinZoneId: "zone-neck", sortOrder: 1 }
            ]
          },
          stepCompletions: [
            { routineStepId: "step-1", completed: true },
            { routineStepId: "step-2", completed: false, skippedReason: "stung" }
          ]
        }
      ]
    );

    assert.equal(items.length, 1);
    assert.equal(items[0].type, "routine_completion");
    assert.equal(items[0].skinZoneId, "zone-neck");
    assert.equal(items[0].summary, "1 completed step, 1 skipped.");
  });

  it("includes product usage as a zone timeline event", () => {
    const items = buildTimeline(
      [],
      [],
      [],
      [
        {
          id: "usage-1",
          usedAt: new Date("2026-06-30T08:00:00.000Z"),
          skinZoneId: "zone-face",
          reactionNote: "No immediate reaction",
          product: { name: "Daily moisturizer" }
        }
      ],
      []
    );

    assert.equal(items[0].type, "product_usage");
    assert.equal(items[0].skinZoneId, "zone-face");
    assert.equal(items[0].title, "Daily moisturizer");
  });
});
