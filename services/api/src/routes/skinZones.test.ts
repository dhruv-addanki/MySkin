import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_SKIN_ZONES } from "@myskin/shared";
import { missingDefaultSkinZones } from "./skinZones";

describe("skin-zone defaults", () => {
  it("backfills every shared default zone that is missing", () => {
    const missing = missingDefaultSkinZones(["Face", "Neck", "Inner elbows", "Outer elbows"]);

    assert.deepEqual(missing, ["Hands", "Knee creases", "Legs", "Torso"]);
  });

  it("does not duplicate existing default names", () => {
    const missing = missingDefaultSkinZones([...DEFAULT_SKIN_ZONES]);

    assert.deepEqual(missing, []);
  });
});
