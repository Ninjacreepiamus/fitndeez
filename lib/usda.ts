import { selectUsdaNutritionSource } from "@/lib/nutrition/usda";
import { round } from "@/lib/utils";

export type NutritionMatch = {
  name: string;
  source: string;
  confidence: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

export async function lookupNutrition(food: string, grams: number): Promise<NutritionMatch | null> {
  const item = {
    input: food,
    normalized_food: food,
    base_food: food,
    quantity: grams / 100,
    unit: "serving",
    quantity_text: `${grams} grams`,
    modifiers: [],
    preparation: [],
    estimated_grams_hint: grams,
    notes: null,
  };
  const selected = await selectUsdaNutritionSource(item);

  if (!selected) {
    return null;
  }
  const ratio = grams / 100;

  return {
    name: selected.name,
    source: selected.source,
    confidence: selected.confidence_score,
    calories: round(selected.per_100g.calories * ratio, 1),
    protein: round(selected.per_100g.protein_g * ratio, 1),
    carbs: round(selected.per_100g.carbs_g * ratio, 1),
    fat: round(selected.per_100g.fat_g * ratio, 1),
  };
}
