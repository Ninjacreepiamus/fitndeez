import { round } from "@/lib/utils";

import type {
  ConfidenceLabel,
  NutritionNumbers,
  NutritionRange,
  PortionEstimate,
  StructuredMealItem,
} from "@/lib/nutrition/types";

function detectFoodProfile(food: string) {
  const value = food.toLowerCase();

  if (value.includes("rib")) return "ribs";
  if (value.includes("wing")) return "wings";
  if (value.includes("onion ring")) return "onion_rings";
  if (value.includes("french fry") || value.includes("fries")) return "fries";
  if (value.includes("pizza")) return "pizza";
  if (value.includes("burger") || value.includes("big mac")) return "burger";
  if (value.includes("mac and cheese") || value.includes("macaroni and cheese")) return "mac_and_cheese";
  if (
    value.includes("pasta") ||
    value.includes("spaghetti") ||
    value.includes("penne") ||
    value.includes("macaroni") ||
    value.includes("noodle") ||
    value.includes("angel hair")
  ) {
    return "pasta";
  }
  return "generic";
}

function expectedCalories(item: StructuredMealItem) {
  const profile = detectFoodProfile(item.normalized_food);

  switch (profile) {
    case "ribs":
      return { min: item.quantity * 80, max: item.quantity * 150 };
    case "wings":
      return { min: item.quantity * 70, max: item.quantity * 140 };
    case "onion_rings":
      return { min: item.quantity * 45, max: item.quantity * 100 };
    case "pizza":
      return { min: item.quantity * 180, max: item.quantity * 450 };
    case "mac_and_cheese":
      return { min: item.quantity * 250, max: item.quantity * 400 };
    case "pasta":
      return { min: item.quantity * 180, max: item.quantity * 320 };
    case "fries":
      return { min: item.quantity * 180, max: item.quantity * 450 };
    case "burger":
      return { min: item.quantity * 350, max: item.quantity * 750 };
    default:
      return null;
  }
}

export function evaluateItemSanity(item: StructuredMealItem, portion: PortionEstimate, estimated: NutritionNumbers) {
  const flags: string[] = [];
  const expected = expectedCalories(item);
  const macroCalories = estimated.protein_g * 4 + estimated.carbs_g * 4 + estimated.fat_g * 9;
  const calorieGap = estimated.calories === 0 ? 0 : Math.abs(macroCalories - estimated.calories) / estimated.calories;

  if (calorieGap > 0.28) {
    flags.push("macro_calorie_mismatch");
  }

  if (portion.grams < 120 && estimated.calories > 650) {
    flags.push("tiny_portion_huge_calories");
  }

  if (["rib", "wing", "strip", "link", "patty", "piece"].includes(item.unit) && estimated.calories / Math.max(item.quantity, 1) > 250) {
    flags.push("count_based_multiplier_suspect");
  }

  if (expected && (estimated.calories < expected.min * 0.7 || estimated.calories > expected.max * 1.3)) {
    flags.push("outside_expected_real_world_range");
  }

  return {
    flags,
    expected_range: expected
      ? {
          calories_min: round(expected.min, 0),
          calories_max: round(expected.max, 0),
        }
      : null,
  };
}

export function evaluateMealSanity(items: Array<{ estimated_nutrition: NutritionNumbers; flags: string[] }>, totals: NutritionNumbers) {
  const flags = [...new Set(items.flatMap((item) => item.flags))];

  if (totals.calories > 2500) {
    flags.push("meal_over_2500_calories");
  }

  const macroCalories = totals.protein_g * 4 + totals.carbs_g * 4 + totals.fat_g * 9;
  if (totals.calories > 0 && Math.abs(macroCalories - totals.calories) / totals.calories > 0.25) {
    flags.push("meal_macro_calorie_mismatch");
  }

  return flags;
}

export function confidenceFromSignals({
  sourceScore,
  portion,
  flags,
  range,
}: {
  sourceScore: number;
  portion: PortionEstimate;
  flags: string[];
  range?: NutritionRange;
}): { label: ConfidenceLabel; score: number } {
  let score = 55;
  const anomalyFlags = flags.filter((flag) => !flag.startsWith("used_") && !flag.startsWith("applied_"));

  score += sourceScore >= 0.9 ? 25 : sourceScore >= 0.75 ? 15 : sourceScore >= 0.55 ? 8 : 0;
  score += portion.unit_compatibility === "direct" ? 18 : portion.unit_compatibility === "converted" ? 10 : 2;
  score -= anomalyFlags.length * 10;

  if (range) {
    const width = (range.calories_max - range.calories_min) / Math.max(range.calories_max, 1);
    if (width > 0.45) {
      score -= 12;
    } else if (width > 0.25) {
      score -= 6;
    }
  }

  const bounded = Math.max(5, Math.min(98, round(score, 0)));

  if (bounded >= 80) {
    return { label: "high", score: bounded };
  }

  if (bounded >= 55) {
    return { label: "medium", score: bounded };
  }

  return { label: "low", score: bounded };
}
