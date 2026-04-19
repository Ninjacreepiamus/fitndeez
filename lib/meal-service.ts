import type { Meal } from "@prisma/client";

import { parseMealInput } from "@/lib/meal-parser";
import { prisma } from "@/lib/prisma";
import { estimateGrams } from "@/lib/quantity";
import { lookupNutrition } from "@/lib/usda";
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
  }>;
};

export async function createMealFromText(userId: string, rawInput: string, occurredAt = new Date()) {
  const parsedFoods = await parseMealInput(rawInput);
  const enrichedFoods = await Promise.all(
    parsedFoods.map(async (item) => {
      const grams = item.estimatedGrams || estimateGrams(item.quantity);
      let match = null;

      try {
        match = await lookupNutrition(item.food, grams);
      } catch (error) {
        console.error("Nutrition lookup failed", {
          food: item.food,
          grams,
          error,
        });
      }

      if (!match) {
        return {
          name: item.food,
          quantity: item.quantity,
          grams,
          calories: 0,
          protein: 0,
          carbs: 0,
          fat: 0,
          confidenceScore: 0,
          nutritionSource: "No USDA match found",
        };
      }

      return {
        name: item.food,
        quantity: item.quantity,
        grams,
        calories: match.calories,
        protein: match.protein,
        carbs: match.carbs,
        fat: match.fat,
        confidenceScore: match.confidence,
        nutritionSource: match.source,
      };
    }),
  );

  const totals = enrichedFoods.reduce(
    (accumulator, item) => ({
      calories: accumulator.calories + item.calories,
      protein: accumulator.protein + item.protein,
      carbs: accumulator.carbs + item.carbs,
      fat: accumulator.fat + item.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );

  return prisma.meal.create({
    data: {
      userId,
      rawInput,
      occurredAt,
      totalCalories: round(totals.calories, 1),
      totalProtein: round(totals.protein, 1),
      totalCarbs: round(totals.carbs, 1),
      totalFat: round(totals.fat, 1),
      foodEntries: {
        create: enrichedFoods,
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
