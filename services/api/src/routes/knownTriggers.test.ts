import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { knownTriggerSchema } from "./knownTriggers";

describe("known trigger payload validation", () => {
  it("accepts PRD trigger types and custom labels", () => {
    const parsed = knownTriggerSchema.parse({
      triggerType: "dust",
      label: "Bedroom dust",
      notes: "Worse after cleaning",
      active: true
    });

    assert.equal(parsed.triggerType, "dust");
    assert.equal(parsed.label, "Bedroom dust");
    assert.equal(parsed.notes, "Worse after cleaning");
  });

  it("rejects unsupported trigger types", () => {
    assert.equal(knownTriggerSchema.safeParse({ triggerType: "unsupported", label: "Unsupported" }).success, false);
  });
});
