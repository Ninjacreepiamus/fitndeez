import { describe, expect, it } from "vitest";

import { analyzeStructuredMeal, estimateStructuredMealItem } from "@/lib/nutrition/estimator";
import { estimatePortion } from "@/lib/nutrition/units";
import { rankUsdaCandidates } from "@/lib/nutrition/usda";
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

  it("uses realistic large-ring weight for onion rings", () => {
    const portion = estimatePortion(
      makeItem({
        input: "3 large onion rings",
        normalized_food: "onion rings",
        quantity: 3,
        unit: "ring",
        quantity_text: "3 large rings",
        modifiers: ["large"],
      }),
    );

    expect(portion.grams).toBe(60);
    expect(portion.flags).toContain("used_per_ring_heuristic");
  });

  it("scales prepared pasta by cup instead of a generic 240g cup", () => {
    const portion = estimatePortion(
      makeItem({
        input: "1 cup pasta",
        normalized_food: "pasta",
        quantity: 1,
        unit: "cup",
        quantity_text: "1 cup",
      }),
    );

    expect(portion.grams).toBe(150);
    expect(portion.flags).toContain("used_cup_conversion");
  });

  it("uses realistic branded burger and medium fries serving weights", () => {
    const burgerPortion = estimatePortion(
      makeItem({
        input: "a BigMac",
        normalized_food: "big mac",
        base_food: "burger",
        quantity: 1,
        unit: "serving",
        quantity_text: "1 serving",
      }),
    );

    const friesPortion = estimatePortion(
      makeItem({
        input: "medium fry",
        normalized_food: "french fries",
        base_food: "french fries",
        quantity: 1,
        unit: "serving",
        quantity_text: "1 serving",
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

describe("USDA ranking", () => {
  it("prefers generic rib entries over platter-sized or branded rack entries", () => {
    const item = makeItem({
      input: "6 baby back BBQ ribs",
      normalized_food: "baby back ribs",
      base_food: "pork ribs",
      quantity: 6,
      unit: "rib",
      quantity_text: "6 ribs",
      modifiers: ["BBQ", "baby back"],
      preparation: ["bbq"],
    });

    const ranked = rankUsdaCandidates(item, "bbq baby back ribs", [
      {
        fdcId: 1,
        description: "Pork, fresh, loin, baby back ribs, cooked",
        foodCategory: "Pork Products",
      },
      {
        fdcId: 2,
        description: "BBQ rib combo platter, full rack with fries",
        brandOwner: "Chain Restaurant",
        foodCategory: "Restaurant Foods",
      },
      {
        fdcId: 3,
        description: "Baby back ribs full rack, restaurant style",
        brandOwner: "Smoke House",
        foodCategory: "Restaurant Foods",
      },
    ]);

    expect(ranked[0].candidate.fdcId).toBe(1);
    expect(ranked[0].score).toBeGreaterThan(ranked[1].score);
  });

  it("prefers a branded Big Mac candidate when the input is explicitly branded", () => {
    const item = makeItem({
      input: "I had a BigMac",
      normalized_food: "big mac",
      base_food: "burger",
      quantity: 1,
      unit: "serving",
      quantity_text: "1 serving",
    });

    const ranked = rankUsdaCandidates(item, "mcdonald big mac", [
      {
        fdcId: 1,
        description: "Big Mac sandwich",
        brandOwner: "McDonald's",
        foodCategory: "Restaurant Foods",
      },
      {
        fdcId: 2,
        description: "Hamburger on bun",
        foodCategory: "Fast Foods",
      },
      {
        fdcId: 3,
        description: "Cheeseburger, double patty",
        foodCategory: "Fast Foods",
      },
    ]);

    expect(ranked[0].candidate.fdcId).toBe(1);
    expect(ranked[0].score).toBeGreaterThan(ranked[1].score);
  });
});

describe("nutrition estimator", () => {
  it("keeps six ribs in a realistic calorie range and documents the rib heuristic", async () => {
    const item = makeItem({
      input: "6 baby back BBQ ribs",
      normalized_food: "baby back ribs",
      base_food: "pork ribs",
      quantity: 6,
      unit: "rib",
      quantity_text: "6 ribs",
      modifiers: ["BBQ", "baby back"],
      preparation: ["bbq"],
    });

    const result = await estimateStructuredMealItem(item, {
      selectNutritionSource: async () => ({
        name: "Pork, fresh, loin, baby back ribs, cooked",
        source: "USDA FDC 1",
        confidence_score: 0.84,
        matched_query: "baby back ribs",
        selection_log: ["selected generic pork baby back ribs"],
        per_100g: {
          calories: 285,
          protein_g: 18,
          carbs_g: 0,
          fat_g: 23,
        },
      }),
    });

    expect(result.estimated_nutrition.calories).toBeGreaterThanOrEqual(700);
    expect(result.estimated_nutrition.calories).toBeLessThanOrEqual(850);
    expect(result.flags).toContain("used_per_rib_heuristic");
    expect(result.confidence).toBe("medium");
    expect(result.explanation).toMatchInlineSnapshot(
      `"Matched Pork, fresh, loin, baby back ribs, cooked from USDA FDC 1. USDA query "baby back ribs" ranked highest among generic candidates. Estimated about 45g edible meat per baby back rib. USDA match did not explicitly include BBQ sauce, so a modest sauce carb adjustment was applied. Result falls within the expected real-world range for this item."`,
    );
  });

  it("falls back when a suspicious rib candidate would blow past sane calories", async () => {
    const item = makeItem({
      input: "6 baby back BBQ ribs",
      normalized_food: "baby back ribs",
      base_food: "pork ribs",
      quantity: 6,
      unit: "rib",
      quantity_text: "6 ribs",
      modifiers: ["BBQ", "baby back"],
      preparation: ["bbq"],
    });

    const result = await estimateStructuredMealItem(item, {
      selectNutritionSource: async () => ({
        name: "BBQ rib combo platter, full rack with fries",
        source: "USDA FDC 999",
        confidence_score: 0.58,
        matched_query: "bbq baby back ribs",
        selection_log: ["selected suspicious platter result"],
        per_100g: {
          calories: 900,
          protein_g: 15,
          carbs_g: 30,
          fat_g: 75,
        },
      }),
    });

    expect(result.nutrition_source).toBe("Heuristic fallback");
    expect(result.estimated_nutrition.calories).toBeLessThan(1000);
    expect(result.selection_log.join(" ")).toContain("Replaced USDA estimate with fallback reference");
  });

  it("keeps onion rings in a plausible range", async () => {
    const item = makeItem({
      input: "3 large onion rings",
      normalized_food: "onion rings",
      base_food: "onion rings",
      quantity: 3,
      unit: "ring",
      quantity_text: "3 large rings",
      modifiers: ["large"],
      preparation: ["fried"],
    });

    const result = await estimateStructuredMealItem(item, {
      selectNutritionSource: async () => ({
        name: "Onion rings, breaded and fried",
        source: "USDA FDC 22",
        confidence_score: 0.82,
        matched_query: "fried onion rings",
        selection_log: ["selected onion rings"],
        per_100g: {
          calories: 400,
          protein_g: 4.5,
          carbs_g: 41,
          fat_g: 24,
        },
      }),
    });

    expect(result.estimated_nutrition.calories).toBeGreaterThanOrEqual(200);
    expect(result.estimated_nutrition.calories).toBeLessThanOrEqual(260);
  });

  it("handles wings, fries, pizza, pasta, and mixed sauced dishes with sane totals", async () => {
    const items = [
      makeItem({
        input: "8 buffalo wings",
        normalized_food: "chicken wings",
        base_food: "chicken wings",
        quantity: 8,
        unit: "wing",
        quantity_text: "8 wings",
        modifiers: ["buffalo"],
      }),
      makeItem({
        input: "medium fries",
        normalized_food: "french fries",
        base_food: "french fries",
        quantity: 1,
        unit: "serving",
        quantity_text: "1 serving",
      }),
      makeItem({
        input: "2 slices pizza",
        normalized_food: "pizza",
        base_food: "pizza",
        quantity: 2,
        unit: "slice",
        quantity_text: "2 slices",
      }),
      makeItem({
        input: "1 cup pasta with sauce",
        normalized_food: "pasta",
        base_food: "pasta",
        quantity: 1,
        unit: "cup",
        quantity_text: "1 cup",
        modifiers: ["sauce"],
      }),
    ];

    const analysis = await analyzeStructuredMeal(items, {
      selectNutritionSource: async (item) => {
        if (item.normalized_food.includes("wing")) {
          return {
            name: "Chicken wing, cooked",
            source: "USDA FDC 10",
            confidence_score: 0.84,
            matched_query: "chicken wing",
            selection_log: [],
            per_100g: { calories: 265, protein_g: 23, carbs_g: 0, fat_g: 19 },
          };
        }

        if (item.normalized_food.includes("fries")) {
          return {
            name: "French fries",
            source: "USDA FDC 11",
            confidence_score: 0.84,
            matched_query: "french fries",
            selection_log: [],
            per_100g: { calories: 312, protein_g: 3.4, carbs_g: 41, fat_g: 15 },
          };
        }

        if (item.normalized_food.includes("pizza")) {
          return {
            name: "Cheese pizza",
            source: "USDA FDC 12",
            confidence_score: 0.84,
            matched_query: "cheese pizza",
            selection_log: [],
            per_100g: { calories: 270, protein_g: 11, carbs_g: 33, fat_g: 10 },
          };
        }

        return {
          name: "Prepared pasta",
          source: "USDA FDC 13",
          confidence_score: 0.8,
          matched_query: "prepared pasta",
          selection_log: [],
          per_100g: { calories: 160, protein_g: 6, carbs_g: 29, fat_g: 2.5 },
        };
      },
    });

    expect(analysis.meal_totals.calories).toBeGreaterThan(1400);
    expect(analysis.meal_totals.calories).toBeLessThan(2100);
    expect(analysis.items).toHaveLength(4);
  });

  it("returns a sane total for a BigMac and medium fry meal", async () => {
    const items = [
      makeItem({
        input: "a BigMac",
        normalized_food: "big mac",
        base_food: "burger",
        quantity: 1,
        unit: "serving",
        quantity_text: "1 serving",
      }),
      makeItem({
        input: "medium fry",
        normalized_food: "french fries",
        base_food: "french fries",
        quantity: 1,
        unit: "serving",
        quantity_text: "1 serving",
        modifiers: ["medium"],
        preparation: ["fried"],
      }),
    ];

    const analysis = await analyzeStructuredMeal(items, {
      selectNutritionSource: async (item) => {
        if (item.normalized_food.includes("big mac")) {
          return {
            name: "Big Mac sandwich",
            source: "USDA FDC 101",
            confidence_score: 0.9,
            matched_query: "mcdonald big mac",
            selection_log: ["selected branded Big Mac candidate"],
            per_100g: { calories: 268, protein_g: 11.5, carbs_g: 21, fat_g: 15.5 },
          };
        }

        return {
          name: "French fries",
          source: "USDA FDC 102",
          confidence_score: 0.86,
          matched_query: "french fries",
          selection_log: ["selected fries candidate"],
          per_100g: { calories: 312, protein_g: 3.4, carbs_g: 41, fat_g: 15 },
        };
      },
    });

    expect(analysis.items).toHaveLength(2);
    expect(analysis.meal_totals.calories).toBeGreaterThan(900);
    expect(analysis.meal_totals.calories).toBeLessThan(980);
    expect(analysis.meal_totals.protein_g).toBeGreaterThan(28);
    expect(analysis.meal_totals.carbs_g).toBeGreaterThan(90);
    expect(analysis.meal_totals.fat_g).toBeGreaterThan(48);
    expect(analysis.overall_confidence).toBe("medium");
  });
});
