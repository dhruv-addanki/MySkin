import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { productSchema, usageSchema } from "./products";

describe("product payload validation", () => {
  it("accepts rich PRD product setup fields", () => {
    const parsed = productSchema.parse({
      name: "Barrier cream",
      brand: "Test Brand",
      productType: "moisturizer",
      fragranceFree: true,
      prescription: false,
      activeIngredient: "ceramides",
      ingredientText: "Ceramide blend",
      startedAt: "2026-06-29T12:00:00.000Z",
      stoppedAt: "2026-07-01T12:00:00.000Z",
      zoneIdsUsed: ["zone_face", "zone_neck"],
      patchTestResult: "No reaction after 24 hours",
      notes: "User-entered reaction note"
    });

    assert.deepEqual(parsed.zoneIdsUsed, ["zone_face", "zone_neck"]);
    assert.equal(parsed.patchTestResult, "No reaction after 24 hours");
  });

  it("accepts product usage amount and routine context", () => {
    const parsed = usageSchema.parse({
      productId: "product_123",
      skinZoneId: "zone_123",
      usedAt: "2026-06-29T12:00:00.000Z",
      amount: "pea-sized",
      usedAsPartOfRoutine: true,
      reactionNote: "No immediate reaction"
    });

    assert.equal(parsed.amount, "pea-sized");
    assert.equal(parsed.usedAsPartOfRoutine, true);
  });
});
