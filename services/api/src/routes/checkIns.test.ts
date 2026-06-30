import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkInSchema } from "./checkIns";

describe("check-in payload validation", () => {
  it("accepts rich check-in context and an attached photo reference", () => {
    const parsed = checkInSchema.parse({
      checkInType: "flare",
      loggedAt: "2026-06-29T12:00:00.000Z",
      photoEntryId: "photo_123",
      knownTriggerIds: ["trigger_sweat", "trigger_dust"],
      itchScore: 7,
      drynessScore: 6,
      inflammationScore: 5,
      painBurningScore: 4,
      sleepImpact: true,
      scratchingTouchingScore: 6,
      bleedingLevel: "mild",
      weepingOozingLevel: "none",
      crackingLevel: "moderate",
      flakingLevel: "mild",
      eyeAreaInvolved: true,
      rapidSpreading: false,
      feverOrSystemicSymptoms: false,
      crustingLevel: "mild",
      infectionLikeDescription: "User noticed yellow crusting near the edge",
      stressScore: 8,
      sleepQualityScore: 3,
      workoutSweat: true,
      sunExposure: "light",
      showerTemperature: "warm",
      alcohol: false,
      dietNote: "Spicy food at dinner",
      weatherNote: "Hot, humid day",
      newProductUsed: true,
      fragranceOrDetergentExposure: true,
      freeformNote: "Backfilled from yesterday",
      zones: [{ skinZoneId: "zone_123", itchScore: 7, drynessScore: 6, inflammationScore: 5, note: "Left side worse" }]
    });

    assert.equal(parsed.photoEntryId, "photo_123");
    assert.equal(parsed.checkInType, "flare");
    assert.equal(parsed.eyeAreaInvolved, true);
    assert.equal(parsed.infectionLikeDescription, "User noticed yellow crusting near the edge");
    assert.deepEqual(parsed.knownTriggerIds, ["trigger_sweat", "trigger_dust"]);
    assert.equal(parsed.zones[0].note, "Left side worse");
  });

  it("rejects invalid scores and invalid backfill dates", () => {
    assert.equal(checkInSchema.safeParse({ itchScore: 11 }).success, false);
    assert.equal(checkInSchema.safeParse({ loggedAt: "2026-06-29" }).success, false);
  });
});
