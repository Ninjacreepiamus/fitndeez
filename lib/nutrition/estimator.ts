import { round } from "@/lib/utils";

import { confidenceFromSignals, evaluateItemSanity, evaluateMealSanity } from "@/lib/nutrition/sanity";
import type {
  MealAnalysis,
  NutritionAnalysisItem,
  NutritionNumbers,
  NutritionRange,
  PortionEstimate,
  SelectedNutritionSource,
  StructuredMealItem,
} from "@/lib/nutrition/types";
import { estimatePortion } from "@/lib/nutrition/units";
import { selectUsdaNutritionSource } from "@/lib/nutrition/usda";

function detectFoodProfile(food: string) {
  const value = food.toLowerCase();

  if (value.includes("rib")) return "ribs";
  if (value.includes("wing")) return "wings";
  if (value.includes("onion ring")) return "onion_rings";
  if (value.includes("french fry") || value.includes("fries")) return "fries";
  if (value.includes("pizza")) return "pizza";
  if (value.includes("burger") || value.includes("big mac")) return "burger";
  if (value.includes("mac and cheese") || value.includes("macaroni and cheese")) return "mac_and_cheese";
  if (value.includes("pasta") || value.includes("spaghetti") || value.includes("penne") || value.includes("macaroni")) return "pasta";
  return "generic";
}

function scaleNutrition(per100: NutritionNumbers, grams: number): NutritionNumbers {
  const ratio = grams / 100;

  return {
    calories: round(per100.calories * ratio, 1),
    protein_g: round(per100.protein_g * ratio, 1),
    carbs_g: round(per100.carbs_g * ratio, 1),
    fat_g: round(per100.fat_g * ratio, 1),
  };
}

function scaleRange(per100: NutritionNumbers, portion: PortionEstimate): NutritionRange {
  const min = scaleNutrition(per100, portion.min_grams);
  const max = scaleNutrition(per100, portion.max_grams);

  return {
    calories_min: round(Math.min(min.calories, max.calories), 0),
    calories_max: round(Math.max(min.calories, max.calories), 0),
    protein_g_min: round(Math.min(min.protein_g, max.protein_g), 0),
    protein_g_max: round(Math.max(min.protein_g, max.protein_g), 0),
    carbs_g_min: round(Math.min(min.carbs_g, max.carbs_g), 0),
    carbs_g_max: round(Math.max(min.carbs_g, max.carbs_g), 0),
    fat_g_min: round(Math.min(min.fat_g, max.fat_g), 0),
    fat_g_max: round(Math.max(min.fat_g, max.fat_g), 0),
  };
}

function fallbackNutritionForItem(item: StructuredMealItem): SelectedNutritionSource {
  const profile = detectFoodProfile(item.normalized_food);

  switch (profile) {
    case "ribs":
      return {
        name: "Generic pork baby back ribs",
        source: "Heuristic fallback",
        confidence_score: 0.42,
        matched_query: item.normalized_food,
        selection_log: ["No strong USDA candidate found, so a generic rib reference profile was used."],
        per_100g: {
          calories: 285,
          protein_g: 18,
          carbs_g: 0,
          fat_g: 23,
        },
      };
    case "wings":
      return {
        name: "Generic cooked chicken wings",
        source: "Heuristic fallback",
        confidence_score: 0.45,
        matched_query: item.normalized_food,
        selection_log: ["No strong USDA candidate found, so a generic wing profile was used."],
        per_100g: {
          calories: 265,
          protein_g: 23,
          carbs_g: 0,
          fat_g: 19,
        },
      };
    case "onion_rings":
      return {
        name: "Generic fried onion rings",
        source: "Heuristic fallback",
        confidence_score: 0.45,
        matched_query: item.normalized_food,
        selection_log: ["No strong USDA candidate found, so a generic fried onion-ring profile was used."],
        per_100g: {
          calories: 400,
          protein_g: 4.5,
          carbs_g: 41,
          fat_g: 24,
        },
      };
    case "fries":
      return {
        name: "Generic French fries",
        source: "Heuristic fallback",
        confidence_score: 0.45,
        matched_query: item.normalized_food,
        selection_log: ["No strong USDA candidate found, so a generic fries profile was used."],
        per_100g: {
          calories: 312,
          protein_g: 3.4,
          carbs_g: 41,
          fat_g: 15,
        },
      };
    case "pizza":
      return {
        name: "Generic cheese pizza",
        source: "Heuristic fallback",
        confidence_score: 0.45,
        matched_query: item.normalized_food,
        selection_log: ["No strong USDA candidate found, so a generic pizza profile was used."],
        per_100g: {
          calories: 270,
          protein_g: 11,
          carbs_g: 33,
          fat_g: 10,
        },
      };
    case "burger":
      return {
        name: item.normalized_food.includes("big mac") ? "Big Mac style burger" : "Generic burger",
        source: "Heuristic fallback",
        confidence_score: item.normalized_food.includes("big mac") ? 0.52 : 0.45,
        matched_query: item.normalized_food,
        selection_log: [
          item.normalized_food.includes("big mac")
            ? "No strong USDA candidate found, so a Big Mac style burger reference profile was used."
            : "No strong USDA candidate found, so a generic burger profile was used.",
        ],
        per_100g: item.normalized_food.includes("big mac")
          ? {
              calories: 268,
              protein_g: 11.5,
              carbs_g: 21,
              fat_g: 15.5,
            }
          : {
              calories: 295,
              protein_g: 14,
              carbs_g: 20,
              fat_g: 18,
            },
      };
    case "mac_and_cheese":
      return {
        name: "Generic prepared macaroni and cheese",
        source: "Heuristic fallback",
        confidence_score: 0.48,
        matched_query: item.normalized_food,
        selection_log: ["No strong USDA candidate found, so a generic mac-and-cheese profile was used."],
        per_100g: {
          calories: 170,
          protein_g: 6,
          carbs_g: 20,
          fat_g: 7.5,
        },
      };
    case "pasta":
      return {
        name: "Generic prepared pasta",
        source: "Heuristic fallback",
        confidence_score: 0.45,
        matched_query: item.normalized_food,
        selection_log: ["No strong USDA candidate found, so a generic pasta profile was used."],
        per_100g: {
          calories: 160,
          protein_g: 6,
          carbs_g: 29,
          fat_g: 2.5,
        },
      };
    default:
      return {
        name: "Generic prepared mixed dish",
        source: "Heuristic fallback",
        confidence_score: 0.35,
        matched_query: item.normalized_food,
        selection_log: ["No strong USDA candidate found, so a conservative mixed-dish profile was used."],
        per_100g: {
          calories: 180,
          protein_g: 10,
          carbs_g: 16,
          fat_g: 8,
        },
      };
  }
}

function addBbqAdjustment(item: StructuredMealItem, estimated: NutritionNumbers, range: NutritionRange, source: SelectedNutritionSource) {
  const hasBbq = item.modifiers.some((modifier) => modifier.toLowerCase() === "bbq") || item.preparation.some((modifier) => modifier.toLowerCase() === "bbq");
  const sourceMentionsSauce = `${source.name} ${source.matched_query}`.toLowerCase().includes("bbq") || source.name.toLowerCase().includes("sauce");

  if (!hasBbq || sourceMentionsSauce) {
    return {
      estimated,
      range,
      flags: [],
      explanation: null as string | null,
    };
  }

  const carbsBoost = Math.max(item.quantity * 1.5, 4);
  const calorieBoost = carbsBoost * 4;

  return {
    estimated: {
      ...estimated,
      calories: round(estimated.calories + calorieBoost, 1),
      carbs_g: round(estimated.carbs_g + carbsBoost, 1),
    },
    range: {
      ...range,
      calories_min: round(range.calories_min + calorieBoost * 0.75, 0),
      calories_max: round(range.calories_max + calorieBoost * 1.25, 0),
      carbs_g_min: round(range.carbs_g_min + carbsBoost * 0.75, 0),
      carbs_g_max: round(range.carbs_g_max + carbsBoost * 1.25, 0),
    },
    flags: ["applied_bbq_sauce_adjustment"],
    explanation: "USDA match did not explicitly include BBQ sauce, so a modest sauce carb adjustment was applied.",
  };
}

function buildExplanation(item: StructuredMealItem, source: SelectedNutritionSource, portion: PortionEstimate, adjustmentExplanation: string | null, flags: string[]) {
  const parts = [
    `Matched ${source.name} from ${source.source}.`,
    source.source.startsWith("USDA")
      ? `USDA query "${source.matched_query}" ranked highest among generic candidates.`
      : `Used a heuristic fallback because USDA did not return a reliable candidate.`,
    portion.assumption,
  ];

  if (adjustmentExplanation) {
    parts.push(adjustmentExplanation);
  }

  if (flags.includes("outside_expected_real_world_range")) {
    parts.push("Result was checked against a real-world serving range and marked lower confidence.");
  } else {
    parts.push("Result falls within the expected real-world range for this item.");
  }

  return parts.join(" ");
}

type EstimatorDependencies = {
  selectNutritionSource?: typeof selectUsdaNutritionSource;
};

export async function estimateStructuredMealItem(
  item: StructuredMealItem,
  dependencies: EstimatorDependencies = {},
): Promise<NutritionAnalysisItem> {
  const portion = estimatePortion(item);
  const selectNutritionSource = dependencies.selectNutritionSource ?? selectUsdaNutritionSource;
  let source = await selectNutritionSource(item);
  const selectionLog = [...(source?.selection_log ?? [])];

  if (!source) {
    source = fallbackNutritionForItem(item);
  }

  let estimated = scaleNutrition(source.per_100g, portion.grams);
  let range = scaleRange(source.per_100g, portion);

  const sauceAdjustment = addBbqAdjustment(item, estimated, range, source);
  estimated = sauceAdjustment.estimated;
  range = sauceAdjustment.range;

  const sanity = evaluateItemSanity(item, portion, estimated);
  const flags = [...new Set([...portion.flags, ...sauceAdjustment.flags, ...sanity.flags])];

  if (sanity.flags.includes("outside_expected_real_world_range") && source.source.startsWith("USDA") && source.confidence_score < 0.82) {
    const fallbackSource = fallbackNutritionForItem(item);
    const fallbackEstimated = scaleNutrition(fallbackSource.per_100g, portion.grams);
    const fallbackRange = scaleRange(fallbackSource.per_100g, portion);
    const fallbackSanity = evaluateItemSanity(item, portion, fallbackEstimated);

    if (fallbackSanity.flags.length <= sanity.flags.length) {
      source = fallbackSource;
      estimated = fallbackEstimated;
      range = fallbackRange;
      selectionLog.push("Replaced USDA estimate with fallback reference because the original result looked unrealistic for the portion.");
    }
  }

  const finalSanity = evaluateItemSanity(item, portion, estimated);
  const finalFlags = [...new Set([...portion.flags, ...sauceAdjustment.flags, ...finalSanity.flags])];
  const confidence = confidenceFromSignals({
    sourceScore: source.confidence_score,
    portion,
    flags: finalFlags,
    range,
  });

  return {
    input: item.input,
    normalized_food: item.normalized_food,
    quantity: item.quantity,
    unit: item.unit,
    modifiers: item.modifiers,
    preparation: item.preparation,
    grams: round(portion.grams, 1),
    estimated_nutrition: estimated,
    range: confidence.label === "high" ? undefined : range,
    confidence: confidence.label,
    confidence_score: confidence.score,
    flags: finalFlags,
    explanation: buildExplanation(item, source, portion, sauceAdjustment.explanation, finalFlags),
    nutrition_source: source.source,
    matched_food: source.name,
    selection_log: [...selectionLog, ...(source.selection_log ?? [])],
  };
}

function sumNutrition(values: NutritionNumbers[]) {
  return values.reduce(
    (accumulator, current) => ({
      calories: round(accumulator.calories + current.calories, 1),
      protein_g: round(accumulator.protein_g + current.protein_g, 1),
      carbs_g: round(accumulator.carbs_g + current.carbs_g, 1),
      fat_g: round(accumulator.fat_g + current.fat_g, 1),
    }),
    { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  );
}

function sumRanges(ranges: NutritionRange[]) {
  return ranges.reduce(
    (accumulator, current) => ({
      calories_min: round(accumulator.calories_min + current.calories_min, 0),
      calories_max: round(accumulator.calories_max + current.calories_max, 0),
      protein_g_min: round(accumulator.protein_g_min + current.protein_g_min, 0),
      protein_g_max: round(accumulator.protein_g_max + current.protein_g_max, 0),
      carbs_g_min: round(accumulator.carbs_g_min + current.carbs_g_min, 0),
      carbs_g_max: round(accumulator.carbs_g_max + current.carbs_g_max, 0),
      fat_g_min: round(accumulator.fat_g_min + current.fat_g_min, 0),
      fat_g_max: round(accumulator.fat_g_max + current.fat_g_max, 0),
    }),
    {
      calories_min: 0,
      calories_max: 0,
      protein_g_min: 0,
      protein_g_max: 0,
      carbs_g_min: 0,
      carbs_g_max: 0,
      fat_g_min: 0,
      fat_g_max: 0,
    },
  );
}

export async function analyzeStructuredMeal(items: StructuredMealItem[], dependencies: EstimatorDependencies = {}): Promise<MealAnalysis> {
  const analyzedItems = await Promise.all(items.map((item) => estimateStructuredMealItem(item, dependencies)));
  const mealTotals = sumNutrition(analyzedItems.map((item) => item.estimated_nutrition));
  const mealFlags = evaluateMealSanity(analyzedItems, mealTotals);
  const overallConfidence =
    analyzedItems.some((item) => item.confidence === "low")
      ? "low"
      : analyzedItems.some((item) => item.confidence === "medium") || mealFlags.length > 0
        ? "medium"
        : "high";

  const ranges = analyzedItems.flatMap((item) => (item.range ? [item.range] : []));

  return {
    items: analyzedItems,
    meal_totals: mealTotals,
    range: ranges.length > 0 ? sumRanges(ranges) : undefined,
    overall_confidence: overallConfidence,
    flags: mealFlags,
  };
}
