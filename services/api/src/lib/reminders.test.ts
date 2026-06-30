import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatReminderTime, isValidReminderTime } from "./reminders";

describe("reminder time helpers", () => {
  it("formats valid 24-hour reminder times", () => {
    assert.equal(formatReminderTime(8, 5), "08:05");
    assert.equal(formatReminderTime(20, 30), "20:30");
  });

  it("rejects invalid reminder times", () => {
    assert.equal(isValidReminderTime(24, 0), false);
    assert.equal(isValidReminderTime(12, 60), false);
    assert.equal(formatReminderTime(12.5, 0), null);
  });
});
