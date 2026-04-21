import { describe, expect, it } from "vitest";

import { analyzeMealWithOpenAI } from "@/lib/nutrition/openai-estimator";

describe("OpenAI nutrition estimator", () => {
  it("estimates the full meal from OpenAI output", async () => {
    const analysis = await analyzeMealWithOpenAI("about 2 cups of Chinese angelhair noodles with chicken and pork", {
      createResponse: async () =>
        JSON.stringify({
          items: [
            {
              input: "about 2 cups of Chinese angelhair noodles",
              food_name: "Chinese angel hair noodles, cooked",
              quantity: 2,
              unit: "cup",
              modifiers: [],
              preparation: ["boiled"],
              estimated_grams: 300,
              estimated_grams_min: 250,
              estimated_grams_max: 360,
              calories: 480,
              protein_g: 18,
              carbs_g: 87,
              fat_g: 7.5,
              calories_min: 400,
              calories_max: 575,
              protein_g_min: 15,
              protein_g_max: 22,
              carbs_g_min: 72,
              carbs_g_max: 104,
              fat_g_min: 5,
              fat_g_max: 11,
              confidence: "medium",
              assumptions: ["Assumed cooked noodles because the portion was given in cups."],
              notes: null,
            },
            {
              input: "chicken in noodle dish",
              food_name: "chicken, cooked",
              quantity: 0.5,
              unit: "serving",
              modifiers: ["mixed in"],
              preparation: [],
              estimated_grams: 70,
              calories: 116,
              protein_g: 22,
              carbs_g: 0,
              fat_g: 2.5,
              confidence: "medium",
              assumptions: ["Assumed a small amount of cooked chicken mixed into the dish."],
              notes: null,
            },
            {
              input: "pork in noodle dish",
              food_name: "pork, cooked",
              quantity: 0.5,
              unit: "serving",
              modifiers: ["mixed in"],
              preparation: [],
              estimated_grams: 70,
              calories: 169,
              protein_g: 19,
              carbs_g: 0,
              fat_g: 9.8,
              confidence: "medium",
              assumptions: ["Assumed a small amount of cooked pork mixed into the dish."],
              notes: null,
            },
          ],
        }),
    });

    expect(analysis.items).toHaveLength(3);
    expect(analysis.items.every((item) => item.nutrition_source === "OpenAI GPT-5.4")).toBe(true);
    expect(analysis.meal_totals.calories).toBeGreaterThan(750);
    expect(analysis.meal_totals.calories).toBeLessThan(800);
    expect(analysis.meal_totals.protein_g).toBe(59);
    expect(analysis.flags).not.toContain("meal_over_2500_calories");
  });

  it("retries when OpenAI returns an impossible cooked noodle estimate", async () => {
    let calls = 0;

    const analysis = await analyzeMealWithOpenAI("about 2 cups of Chinese angelhair noodles with chicken and pork", {
      createResponse: async () => {
        calls += 1;

        if (calls === 1) {
          return JSON.stringify({
            items: [
              {
                input: "about 2 cups of Chinese angelhair noodles",
                food_name: "Chinese angel hair noodles, cooked",
                quantity: 2,
                unit: "cup",
                modifiers: [],
                preparation: ["boiled"],
                estimated_grams: 300,
                calories: 4000,
                protein_g: 172,
                carbs_g: 650,
                fat_g: 8,
                confidence: "high",
                assumptions: ["Incorrectly treated cooked noodles like an extreme dry entry."],
                notes: null,
              },
            ],
          });
        }

        return JSON.stringify({
          items: [
            {
              input: "about 2 cups of Chinese angelhair noodles",
              food_name: "Chinese angel hair noodles, cooked",
              quantity: 2,
              unit: "cup",
              modifiers: [],
              preparation: ["boiled"],
              estimated_grams: 300,
              estimated_grams_min: 250,
              estimated_grams_max: 360,
              calories: 480,
              protein_g: 18,
              carbs_g: 87,
              fat_g: 7.5,
              calories_min: 400,
              calories_max: 575,
              protein_g_min: 15,
              protein_g_max: 22,
              carbs_g_min: 72,
              carbs_g_max: 104,
              fat_g_min: 5,
              fat_g_max: 11,
              confidence: "medium",
              assumptions: ["Corrected to cooked noodle nutrition for a cup-based portion."],
              notes: null,
            },
          ],
        });
      },
    });

    expect(calls).toBe(2);
    expect(analysis.meal_totals.calories).toBe(480);
    expect(analysis.meal_totals.protein_g).toBe(18);
    expect(analysis.items[0].flags).not.toContain("outside_expected_real_world_range");
  });
});
