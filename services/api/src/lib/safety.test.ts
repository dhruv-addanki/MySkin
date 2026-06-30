import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clinicianFollowUpSummary, isUnsafeMedicalCopy, sanitizeMedicalCopy } from "./safety";

describe("medical copy safety", () => {
  it("detects diagnostic and treatment-directive phrasing", () => {
    assert.equal(isUnsafeMedicalCopy("You have eczema."), true);
    assert.equal(isUnsafeMedicalCopy("This is an infection."), true);
    assert.equal(isUnsafeMedicalCopy("Diagnose this photo."), true);
    assert.equal(isUnsafeMedicalCopy("Stop using your prescription."), true);
    assert.equal(isUnsafeMedicalCopy("Use this medication twice daily."), true);
  });

  it("allows cautious tracking language", () => {
    assert.equal(isUnsafeMedicalCopy("You logged higher itch after sweat three times."), false);
    assert.equal(isUnsafeMedicalCopy("This may be worth discussing with your clinician."), false);
    assert.equal(isUnsafeMedicalCopy("This is not a diagnosis or treatment plan."), false);
  });

  it("rewrites unsafe copy into clinician-discussion framing", () => {
    const sanitized = sanitizeMedicalCopy("You have eczema. Stop using your prescription.");
    assert.equal(sanitized.includes("You have eczema"), false);
    assert.equal(sanitized.includes("Stop using"), false);
    assert.equal(sanitized.includes("clinician"), true);
  });

  it("uses persistence language without diagnosing", () => {
    const summary = clinicianFollowUpSummary(8);
    assert.equal(summary.includes("8 days"), true);
    assert.equal(summary.includes("clinician"), true);
    assert.equal(isUnsafeMedicalCopy(summary), false);
  });
});
