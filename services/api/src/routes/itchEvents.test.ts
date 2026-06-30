import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { itchEventSchema } from "./itchEvents";

describe("itch event payload validation", () => {
  it("accepts timer end-state context", () => {
    const parsed = itchEventSchema.parse({
      skinZoneId: "zone_123",
      startedAt: "2026-06-30T12:00:00.000Z",
      endedAt: "2026-06-30T12:02:00.000Z",
      itchBefore: 8,
      itchAfter: 4,
      scratched: false,
      interventionUsed: "cold_compress",
      contextNote: "After workout"
    });

    assert.equal(parsed.itchBefore, 8);
    assert.equal(parsed.itchAfter, 4);
    assert.equal(parsed.scratched, false);
    assert.equal(parsed.interventionUsed, "cold_compress");
  });

  it("rejects invalid itch scores", () => {
    assert.equal(itchEventSchema.safeParse({ itchBefore: 11 }).success, false);
    assert.equal(itchEventSchema.safeParse({ itchBefore: 5, itchAfter: -1 }).success, false);
  });
});
