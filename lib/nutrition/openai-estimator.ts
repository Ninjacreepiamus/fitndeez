import { z } from "zod";

import { getOpenAIClient } from "@/lib/openai";
import { normalizeParsedFood } from "@/lib/meal-parser";
import { confidenceFromSignals, evaluateItemSanity, evaluateMealSanity } from "@/lib/nutrition/sanity";
import { estimatePortion } from "@/lib/nutrition/units";
import type {
  ConfidenceLabel,
  MealAnalysis,
  NutritionAnalysisItem,
  NutritionNumbers,
  NutritionRange,
  PortionEstimate,
  StructuredMealItem,
} from "@/lib/nutrition/types";
import { round } from "@/lib/utils";

const openAiNutritionItemSchema = z.object({
  input: z.string().min(1),
  food_name: z.string().min(1),
  quantity: z.union([z.string().min(1), z.number().positive()]),
  unit: z.string().min(1),
  modifiers: z.array(z.string()).default([]),
  preparation: z.array(z.string()).default([]),
  estimated_grams: z.number().min(1).max(3000),
  estimated_grams_min: z.number().min(1).max(3000).optional(),
  estimated_grams_max: z.number().min(1).max(3000).optional(),
  calories: z.number().min(0).max(5000),
  protein_g: z.number().min(0).max(500),
  carbs_g: z.number().min(0).max(800),
  fat_g: z.number().min(0).max(500),
  calories_min: z.number().min(0).max(5000).optional(),
  calories_max: z.number().min(0).max(5000).optional(),
  protein_g_min: z.number().min(0).max(500).optional(),
  protein_g_max: z.number().min(0).max(500).optional(),
  carbs_g_min: z.number().min(0).max(800).optional(),
  carbs_g_max: z.number().min(0).max(800).optional(),
  fat_g_min: z.number().min(0).max(500).optional(),
  fat_g_max: z.number().min(0).max(500).optional(),
  confidence: z.enum(["high", "medium", "low"]).default("medium"),
  assumptions: z.array(z.string()).default([]),
  notes: z.string().nullable().optional(),
});

const openAiNutritionSchema = z.object({
  items: z.array(openAiNutritionItemSchema).min(1).max(12),
});

type OpenAiNutritionItem = z.infer<typeof openAiNutritionItemSchema>;
type OpenAiNutritionResponse = z.infer<typeof openAiNutritionSchema>;

type OpenAiEstimatorDependencies = {
  createResponse?: (input: Array<{ role: "system" | "user"; content: Array<{ type: "input_text"; text: string }> }>) => Promise<string>;
  model?: string;
  maxAttempts?: number;
};

const OPENAI_NUTRITION_SOURCE = "OpenAI GPT-5.4";

const OPENAI_NUTRITION_INSTRUCTIONS = `
You are a careful nutrition estimator for a meal tracking app.

Return JSON only and do not include markdown, prose, or explanations outside the JSON payload.

Output schema:
{"items":[{"input":"","food_name":"","quantity":0,"unit":"","modifiers":[],"preparation":[],"estimated_grams":0,"estimated_grams_min":0,"estimated_grams_max":0,"calories":0,"protein_g":0,"carbs_g":0,"fat_g":0,"calories_min":0,"calories_max":0,"protein_g_min":0,"protein_g_max":0,"carbs_g_min":0,"carbs_g_max":0,"fat_g_min":0,"fat_g_max":0,"confidence":"medium","assumptions":[],"notes":null}]}

Hard rules:
- Estimate realistic consumed nutrition for the user's meal, not dry/package database entries unless the user explicitly says dry or uncooked.
- Break the meal into the smallest useful set of foods without inventing foods the user did not mention.
- Preserve important food identity words such as baby back ribs, onion rings, mac and cheese, chicken breast, white rice, black beans, french fries, cooked noodles.
- Extract quantity as a number whenever possible and use normalized singular units: cup, tbsp, tsp, oz, lb, gram, piece, slice, ring, rib, wing, strip, link, patty, bowl, scoop, plate, serving.
- For pasta, noodles, rice, beans, or grains measured by cup/bowl/plate, assume cooked/prepared unless the user explicitly says dry, raw, uncooked, or dehydrated.
- For meat mixed into a dish, estimate edible cooked weight.
- Include calories and protein/carbs/fat per item, plus uncertainty ranges.
- Calories should roughly agree with macro calories: protein*4 + carbs*4 + fat*9.
- Use everyday portion assumptions. Do not return extreme estimates for ordinary meals.
- Put assumptions in plain language so the user can understand what was inferred.

Example:
Input: "about 2 cups of Chinese angelhair noodles with chicken and pork"
Output:
{"items":[
  {"input":"about 2 cups of Chinese angelhair noodles","food_name":"Chinese angel hair noodles, cooked","quantity":2,"unit":"cup","modifiers":[],"preparation":["boiled"],"estimated_grams":300,"estimated_grams_min":250,"estimated_grams_max":360,"calories":480,"protein_g":18,"carbs_g":87,"fat_g":7.5,"calories_min":400,"calories_max":575,"protein_g_min":15,"protein_g_max":22,"carbs_g_min":72,"carbs_g_max":104,"fat_g_min":5,"fat_g_max":11,"confidence":"medium","assumptions":["Assumed cooked noodles because the portion was given in cups."],"notes":null},
  {"input":"chicken in noodle dish","food_name":"chicken, cooked","quantity":0.5,"unit":"serving","modifiers":["mixed in"],"preparation":[],"estimated_grams":70,"estimated_grams_min":50,"estimated_grams_max":90,"calories":116,"protein_g":22,"carbs_g":0,"fat_g":2.5,"calories_min":83,"calories_max":149,"protein_g_min":16,"protein_g_max":28,"carbs_g_min":0,"carbs_g_max":0,"fat_g_min":1.8,"fat_g_max":3.3,"confidence":"medium","assumptions":["Assumed a small amount of cooked chicken mixed into the dish."],"notes":null},
  {"input":"pork in noodle dish","food_name":"pork, cooked","quantity":0.5,"unit":"serving","modifiers":["mixed in"],"preparation":[],"estimated_grams":70,"estimated_grams_min":50,"estimated_grams_max":90,"calories":169,"protein_g":19,"carbs_g":0,"fat_g":9.8,"calories_min":121,"calories_max":218,"protein_g_min":14,"protein_g_max":24,"carbs_g_min":0,"carbs_g_max":0,"fat_g_min":7,"fat_g_max":13,"confidence":"medium","assumptions":["Assumed a small amount of cooked pork mixed into the dish."],"notes":null}
]}
`.trim();

function parseJsonPayload(outputText: string) {
  const trimmed = outputText.trim();
  const normalized = trimmed
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");

  const payload = JSON.parse(normalized);
  return openAiNutritionSchema.parse(payload);
}

function confidenceSourceScore(confidence: ConfidenceLabel) {
  switch (confidence) {
    case "high":
      return 0.9;
    case "medium":
      return 0.68;
    case "low":
      return 0.4;
  }
}

function rangeFromItem(item: OpenAiNutritionItem): NutritionRange {
  const caloriesMin = item.calories_min ?? item.calories * 0.8;
  const caloriesMax = item.calories_max ?? item.calories * 1.2;
  const proteinMin = item.protein_g_min ?? item.protein_g * 0.8;
  const proteinMax = item.protein_g_max ?? item.protein_g * 1.2;
  const carbsMin = item.carbs_g_min ?? item.carbs_g * 0.8;
  const carbsMax = item.carbs_g_max ?? item.carbs_g * 1.2;
  const fatMin = item.fat_g_min ?? item.fat_g * 0.8;
  const fatMax = item.fat_g_max ?? item.fat_g * 1.2;

  return {
    calories_min: round(Math.min(caloriesMin, caloriesMax), 0),
    calories_max: round(Math.max(caloriesMin, caloriesMax), 0),
    protein_g_min: round(Math.min(proteinMin, proteinMax), 0),
    protein_g_max: round(Math.max(proteinMin, proteinMax), 0),
    carbs_g_min: round(Math.min(carbsMin, carbsMax), 0),
    carbs_g_max: round(Math.max(carbsMin, carbsMax), 0),
    fat_g_min: round(Math.min(fatMin, fatMax), 0),
    fat_g_max: round(Math.max(fatMin, fatMax), 0),
  };
}

function portionFromModel(item: OpenAiNutritionItem, normalizedItem: StructuredMealItem): PortionEstimate {
  const deterministicPortion = estimatePortion(normalizedItem);
  const minGrams = item.estimated_grams_min ?? item.estimated_grams * 0.8;
  const maxGrams = item.estimated_grams_max ?? item.estimated_grams * 1.2;
  const flags = [...deterministicPortion.flags];

  const differenceRatio = Math.abs(item.estimated_grams - deterministicPortion.grams) / Math.max(deterministicPortion.grams, 1);
  if (differenceRatio > 0.45) {
    flags.push("model_portion_differs_from_unit_heuristic");
  }

  return {
    grams: round(item.estimated_grams, 1),
    min_grams: round(Math.min(minGrams, maxGrams), 1),
    max_grams: round(Math.max(minGrams, maxGrams), 1),
    assumption: `OpenAI estimated ${round(item.estimated_grams, 0)}g consumed portion. ${deterministicPortion.assumption}`,
    unit_compatibility: deterministicPortion.unit_compatibility,
    flags,
  };
}

function nutritionFromItem(item: OpenAiNutritionItem): NutritionNumbers {
  return {
    calories: round(item.calories, 1),
    protein_g: round(item.protein_g, 1),
    carbs_g: round(item.carbs_g, 1),
    fat_g: round(item.fat_g, 1),
  };
}

function buildExplanation(item: OpenAiNutritionItem, portion: PortionEstimate, flags: string[]) {
  const parts = [
    `Estimated by ${OPENAI_NUTRITION_SOURCE}.`,
    portion.assumption,
    ...item.assumptions,
  ];

  if (flags.includes("outside_expected_real_world_range")) {
    parts.push("Result was checked against a real-world serving range and marked lower confidence.");
  } else {
    parts.push("Result falls within the expected real-world range for this item.");
  }

  return parts.join(" ");
}

function analysisItemFromOpenAiItem(item: OpenAiNutritionItem): NutritionAnalysisItem {
  const normalizedItem = normalizeParsedFood({
    input: item.input,
    food_name: item.food_name,
    quantity: item.quantity,
    unit: item.unit,
    modifiers: item.modifiers,
    preparation: item.preparation,
    estimated_grams: item.estimated_grams,
    notes: item.notes,
  });
  const portion = portionFromModel(item, normalizedItem);
  const estimated = nutritionFromItem(item);
  const range = rangeFromItem(item);
  const sanity = evaluateItemSanity(normalizedItem, portion, estimated);
  const flags = [...new Set([...portion.flags, ...sanity.flags])];
  const confidence = confidenceFromSignals({
    sourceScore: confidenceSourceScore(item.confidence),
    portion,
    flags,
    range,
  });

  return {
    input: normalizedItem.input,
    normalized_food: normalizedItem.normalized_food,
    quantity: normalizedItem.quantity,
    unit: normalizedItem.unit,
    modifiers: normalizedItem.modifiers,
    preparation: normalizedItem.preparation,
    grams: portion.grams,
    estimated_nutrition: estimated,
    range: confidence.label === "high" ? undefined : range,
    confidence: flags.length > 0 && confidence.label === "high" ? "medium" : confidence.label,
    confidence_score: confidence.score,
    flags,
    explanation: buildExplanation(item, portion, flags),
    nutrition_source: OPENAI_NUTRITION_SOURCE,
    matched_food: item.food_name,
    selection_log: [
      `OpenAI model confidence: ${item.confidence}.`,
      ...item.assumptions,
      ...(item.notes ? [item.notes] : []),
    ],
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

function buildMealAnalysis(response: OpenAiNutritionResponse): MealAnalysis {
  const analyzedItems = response.items.map((item) => analysisItemFromOpenAiItem(item));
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

function shouldRetryAnalysis(analysis: MealAnalysis) {
  const retryFlags = new Set([
    "macro_calorie_mismatch",
    "tiny_portion_huge_calories",
    "count_based_multiplier_suspect",
    "outside_expected_real_world_range",
    "meal_over_2500_calories",
    "meal_macro_calorie_mismatch",
    "model_portion_differs_from_unit_heuristic",
  ]);

  return analysis.flags.some((flag) => retryFlags.has(flag));
}

function buildInstructions(attempt: number, previousAnalysis: MealAnalysis | null) {
  if (attempt === 1 || !previousAnalysis) {
    return OPENAI_NUTRITION_INSTRUCTIONS;
  }

  const flags = [...new Set(previousAnalysis.flags)].join(", ");
  const previousTotals = previousAnalysis.meal_totals;

  return `${OPENAI_NUTRITION_INSTRUCTIONS}

Retry guidance:
- The previous estimate failed deterministic sanity checks.
- Previous flags: ${flags || "none"}.
- Previous totals: ${previousTotals.calories} Calories, ${previousTotals.protein_g}g protein, ${previousTotals.carbs_g}g carbs, ${previousTotals.fat_g}g fat.
- Re-estimate from the original user meal. Fix impossible portions, dry-vs-cooked assumptions, macro-calorie mismatch, or count-based multiplier mistakes.
`.trim();
}

async function createOpenAiResponse(
  rawInput: string,
  instructions: string,
  dependencies: OpenAiEstimatorDependencies,
) {
  if (dependencies.createResponse) {
    return dependencies.createResponse([
      {
        role: "system",
        content: [{ type: "input_text", text: instructions }],
      },
      {
        role: "user",
        content: [{ type: "input_text", text: rawInput }],
      },
    ]);
  }

  const client = getOpenAIClient();
  const model = dependencies.model ?? process.env.OPENAI_NUTRITION_MODEL ?? "gpt-5.4";
  const response = await client.responses.create({
    model,
    input: [
      {
        role: "system",
        content: [{ type: "input_text", text: instructions }],
      },
      {
        role: "user",
        content: [{ type: "input_text", text: rawInput }],
      },
    ],
    text: {
      format: {
        type: "json_object",
      },
    },
  });

  if (!response.output_text) {
    throw new Error("OpenAI returned an empty nutrition estimate.");
  }

  return response.output_text;
}

export async function analyzeMealWithOpenAI(rawInput: string, dependencies: OpenAiEstimatorDependencies = {}) {
  let lastError: unknown;
  let previousAnalysis: MealAnalysis | null = null;
  const maxAttempts = dependencies.maxAttempts ?? 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const instructions = buildInstructions(attempt, previousAnalysis);
      const outputText = await createOpenAiResponse(rawInput, instructions, dependencies);
      const response = parseJsonPayload(outputText);
      const analysis = buildMealAnalysis(response);

      if (attempt < maxAttempts && shouldRetryAnalysis(analysis)) {
        previousAnalysis = analysis;
        continue;
      }

      return analysis;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError ?? new Error("Unable to estimate meal nutrition with OpenAI.");
}
