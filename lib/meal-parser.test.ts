import { describe, expect, it } from "vitest";

import { normalizeParsedFood, shouldRetryMealParsingResult } from "@/lib/meal-parser";
import { estimatePortion } from "@/lib/nutrition/units";

describe("meal parser normalization", () => {
  it("hydrates generic ribs into baby back ribs when context includes the modifier", () => {
    const item = normalizeParsedFood({
      input: "6 baby back BBQ ribs",
      food_name: "ribs",
      quantity: 6,
      unit: "ribs",
      modifiers: ["BBQ", "baby back"],
      preparation: ["bbq"],
      estimated_grams: null,
      notes: "Kept rib count as individual ribs.",
    });

    expect(item.normalized_food).toBe("baby back ribs");
    expect(item.unit).toBe("rib");
    expect(item.quantity).toBe(6);
    expect(item.modifiers).toEqual(expect.arrayContaining(["BBQ", "baby back"]));
  });

  it("keeps mac and cheese as one dish instead of over-splitting it", () => {
    const item = normalizeParsedFood({
      input: "3/4 cup of mac and cheese",
      food_name: "macaroni & cheese",
      quantity: "3/4",
      unit: "cup",
      modifiers: [],
      preparation: [],
      estimated_grams: null,
      notes: null,
    });

    expect(item.normalized_food).toBe("mac and cheese");
    expect(item.quantity).toBe(0.75);
    expect(item.unit).toBe("cup");
  });

  it("normalizes BigMac and medium fry into useful foods and serving hints", () => {
    const burger = normalizeParsedFood({
      input: "a BigMac",
      food_name: "BigMac",
      quantity: 1,
      unit: "serving",
      modifiers: [],
      preparation: [],
      estimated_grams: 220,
      notes: "Assumed one standard Big Mac sandwich.",
    });

    const fries = normalizeParsedFood({
      input: "medium fry",
      food_name: "fry",
      quantity: 1,
      unit: "serving",
      modifiers: ["medium"],
      preparation: ["fried"],
      estimated_grams: 117,
      notes: "Assumed a medium fries order.",
    });

    expect(burger.normalized_food).toBe("big mac");
    expect(burger.base_food).toBe("burger");
    expect(burger.estimated_grams_hint).toBe(220);
    expect(fries.normalized_food).toBe("french fries");
    expect(fries.modifiers).toContain("medium");
    expect(fries.estimated_grams_hint).toBe(117);
  });
});

describe("meal parser retry heuristics", () => {
  it("retries when multiple foods are collapsed into one vague serving item", () => {
    const shouldRetry = shouldRetryMealParsingResult("3/4 cup of mac and cheese, three large onion rings, and 6 baby back BBQ ribs", [
      {
        input: "3/4 cup of mac and cheese with three large onion rings and 6 baby back BBQ ribs",
        normalized_food: "mac and cheese with onion rings and baby back ribs",
        base_food: "mac and cheese with onion rings and pork ribs",
        quantity: 1,
        unit: "serving",
        quantity_text: "1 serving",
        modifiers: [],
        preparation: [],
        estimated_grams_hint: 450,
        notes: null,
      },
    ]);

    expect(shouldRetry).toBe(true);
  });

  it("retries when count-based foods are returned as generic servings", () => {
    const shouldRetry = shouldRetryMealParsingResult("8 buffalo wings", [
      {
        input: "8 buffalo wings",
        normalized_food: "chicken wings",
        base_food: "chicken wings",
        quantity: 8,
        unit: "serving",
        quantity_text: "8",
        modifiers: ["buffalo"],
        preparation: ["fried", "sauced"],
        estimated_grams_hint: null,
        notes: null,
      },
    ]);

    expect(shouldRetry).toBe(true);
  });
});

describe("vague serving gram hints", () => {
  it("uses the parser gram hint for bowl-style portions instead of a blunt generic serving", () => {
    const portion = estimatePortion({
      input: "chicken bowl",
      normalized_food: "chicken",
      base_food: "chicken",
      quantity: 1,
      unit: "bowl",
      quantity_text: "1 bowl",
      modifiers: [],
      preparation: [],
      estimated_grams_hint: 180,
      notes: "Serving size inferred from bowl context.",
    });

    expect(portion.grams).toBe(180);
    expect(portion.flags).toContain("used_model_gram_hint");
  });
});
