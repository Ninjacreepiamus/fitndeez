import type { Meal } from "@prisma/client";

import { analyzeStructuredMeal } from "@/lib/nutrition/estimator";
import type { MealAnalysis } from "@/lib/nutrition/types";
import { parseMealInput } from "@/lib/meal-parser";
import { prisma } from "@/lib/prisma";
import { round } from "@/lib/utils";

export type SavedMealResponse = Meal & {
  foodEntries: Array<{
    id: string;
    name: string;
    quantity: string;
    grams: number;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    confidenceScore: number | null;
    nutritionSource: string | null;
    confidence?: "high" | "medium" | "low";
    explanation?: string;
    flags?: string[];
    range?: {
      calories_min: number;
      calories_max: number;
      protein_g_min: number;
      protein_g_max: number;
      carbs_g_min: number;
      carbs_g_max: number;
      fat_g_min: number;
      fat_g_max: number;
    };
    selectionLog?: string[];
  }>;
  analysis: MealAnalysis;
};

async function analyzeMealText(rawInput: string) {
  const parsedFoods = await parseMealInput(rawInput);
  const analysis = await analyzeStructuredMeal(parsedFoods);

  for (const item of analysis.items) {
    console.info("[nutrition-estimator]", {
      input: item.input,
      normalized_food: item.normalized_food,
      confidence: item.confidence,
      flags: item.flags,
      selection_log: item.selection_log,
    });
  }

  return analysis;
}

function mapAnalysisFoodEntries(analysis: MealAnalysis) {
  return analysis.items.map((item) => ({
    name: item.normalized_food,
    quantity: `${item.quantity} ${item.unit}`.trim(),
    grams: item.grams,
    calories: item.estimated_nutrition.calories,
    protein: item.estimated_nutrition.protein_g,
    carbs: item.estimated_nutrition.carbs_g,
    fat: item.estimated_nutrition.fat_g,
    confidenceScore: item.confidence_score / 100,
    nutritionSource: item.nutrition_source,
  }));
}

function decorateMealWithAnalysis<T extends Meal & {
  foodEntries: Array<{
    id: string;
    name: string;
    quantity: string;
    grams: number;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    confidenceScore: number | null;
    nutritionSource: string | null;
  }>;
}>(savedMeal: T, analysis: MealAnalysis): SavedMealResponse {
  return {
    ...savedMeal,
    foodEntries: savedMeal.foodEntries.map((entry, index) => {
      const analysisItem = analysis.items[index];

      return {
        ...entry,
        quantity: `${analysisItem.quantity} ${analysisItem.unit}`.trim(),
        confidence: analysisItem.confidence,
        explanation: analysisItem.explanation,
        flags: analysisItem.flags,
        range: analysisItem.range,
        selectionLog: analysisItem.selection_log,
      };
    }),
    analysis,
  };
}

export async function createMealFromText(userId: string, rawInput: string, occurredAt = new Date()) {
  const analysis = await analyzeMealText(rawInput);

  const savedMeal = await prisma.meal.create({
    data: {
      userId,
      rawInput,
      occurredAt,
      totalCalories: round(analysis.meal_totals.calories, 1),
      totalProtein: round(analysis.meal_totals.protein_g, 1),
      totalCarbs: round(analysis.meal_totals.carbs_g, 1),
      totalFat: round(analysis.meal_totals.fat_g, 1),
      foodEntries: {
        create: mapAnalysisFoodEntries(analysis),
      },
    },
    include: {
      foodEntries: {
        orderBy: {
          createdAt: "asc",
        },
      },
    },
  });

  return decorateMealWithAnalysis(savedMeal, analysis);
}

export async function repromptMeal(userId: string, mealId: string) {
  const existingMeal = await prisma.meal.findFirst({
    where: {
      id: mealId,
      userId,
    },
    include: {
      foodEntries: {
        orderBy: {
          createdAt: "asc",
        },
      },
    },
  });

  if (!existingMeal) {
    throw new Error("Meal not found.");
  }

  const analysis = await analyzeMealText(existingMeal.rawInput);

  const updatedMeal = await prisma.meal.update({
    where: {
      id: mealId,
    },
    data: {
      totalCalories: round(analysis.meal_totals.calories, 1),
      totalProtein: round(analysis.meal_totals.protein_g, 1),
      totalCarbs: round(analysis.meal_totals.carbs_g, 1),
      totalFat: round(analysis.meal_totals.fat_g, 1),
      foodEntries: {
        deleteMany: {},
        create: mapAnalysisFoodEntries(analysis),
      },
    },
    include: {
      foodEntries: {
        orderBy: {
          createdAt: "asc",
        },
      },
    },
  });

  return decorateMealWithAnalysis(updatedMeal, analysis);
}

export async function deleteMeal(userId: string, mealId: string) {
  const existingMeal = await prisma.meal.findFirst({
    where: {
      id: mealId,
      userId,
    },
  });

  if (!existingMeal) {
    throw new Error("Meal not found.");
  }

  await prisma.meal.delete({
    where: {
      id: mealId,
    },
  });
}

export function sumMeals<T extends { totalCalories: number; totalProtein: number; totalCarbs: number; totalFat: number }>(
  meals: T[],
) {
  return meals.reduce(
    (accumulator, meal) => ({
      calories: accumulator.calories + meal.totalCalories,
      protein: accumulator.protein + meal.totalProtein,
      carbs: accumulator.carbs + meal.totalCarbs,
      fat: accumulator.fat + meal.totalFat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
}
