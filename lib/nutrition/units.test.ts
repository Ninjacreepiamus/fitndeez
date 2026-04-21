import { describe, expect, it } from "vitest";

import { estimatePortion } from "@/lib/nutrition/units";
import type { StructuredMealItem } from "@/lib/nutrition/types";

function makeItem(overrides: Partial<StructuredMealItem>): StructuredMealItem {
  return {
    input: "placeholder",
    normalized_food: "generic food",
    base_food: "generic food",
    quantity: 1,
    unit: "serving",
    quantity_text: "1 serving",
    modifiers: [],
    preparation: [],
    estimated_grams_hint: null,
    notes: null,
    ...overrides,
  };
}

describe("portion heuristics", () => {
  it("uses a realistic per-rib estimate instead of treating ribs as full servings", () => {
    const portion = estimatePortion(
      makeItem({
        input: "6 baby back BBQ ribs",
        normalized_food: "baby back ribs",
        base_food: "pork ribs",
        quantity: 6,
        unit: "rib",
        quantity_text: "6 ribs",
        modifiers: ["BBQ", "baby back"],
        preparation: ["bbq"],
      }),
    );

    expect(portion.grams).toBe(270);
    expect(portion.flags).toContain("used_per_rib_heuristic");
  });

  it("treats cooked noodles as prepared pasta for cup portions", () => {
    const portion = estimatePortion(
      makeItem({
        input: "about 2 cups of Chinese angelhair noodles",
        normalized_food: "chinese angelhair noodles",
        base_food: "chinese angelhair noodles",
        quantity: 2,
        unit: "cup",
        quantity_text: "2 cups",
        preparation: ["boiled"],
      }),
    );

    expect(portion.grams).toBe(300);
    expect(portion.assumption).toContain("cooked noodle");
  });

  it("uses realistic branded burger and medium fries serving weights", () => {
    const burgerPortion = estimatePortion(
      makeItem({
        input: "a BigMac",
        normalized_food: "big mac",
        base_food: "burger",
      }),
    );
    const friesPortion = estimatePortion(
      makeItem({
        input: "medium fry",
        normalized_food: "french fries",
        base_food: "french fries",
        modifiers: ["medium"],
        preparation: ["fried"],
      }),
    );

    expect(burgerPortion.grams).toBe(220);
    expect(burgerPortion.flags).toContain("used_big_mac_serving_heuristic");
    expect(friesPortion.grams).toBe(117);
    expect(friesPortion.flags).toContain("used_medium_fries_heuristic");
  });
});
