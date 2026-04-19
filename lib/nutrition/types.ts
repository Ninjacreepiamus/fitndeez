export type ConfidenceLabel = "high" | "medium" | "low";

export type StructuredMealItem = {
  input: string;
  normalized_food: string;
  base_food: string;
  quantity: number;
  unit: string;
  quantity_text: string;
  modifiers: string[];
  preparation: string[];
  estimated_grams_hint?: number | null;
  notes?: string | null;
};

export type NutritionNumbers = {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
};

export type NutritionRange = {
  calories_min: number;
  calories_max: number;
  protein_g_min: number;
  protein_g_max: number;
  carbs_g_min: number;
  carbs_g_max: number;
  fat_g_min: number;
  fat_g_max: number;
};

export type PortionEstimate = {
  grams: number;
  min_grams: number;
  max_grams: number;
  assumption: string;
  unit_compatibility: "direct" | "converted" | "heuristic";
  flags: string[];
};

export type UsdaFoodCandidate = {
  fdcId: number;
  description: string;
  brandOwner?: string;
  dataType?: string;
  foodCategory?: string;
  householdServingFullText?: string;
  servingSize?: number;
  servingSizeUnit?: string;
  foodNutrients?: Array<{
    nutrientName?: string;
    value?: number;
  }>;
};

export type RankedUsdaCandidate = {
  candidate: UsdaFoodCandidate;
  score: number;
  query: string;
  reasons: string[];
};

export type SelectedNutritionSource = {
  name: string;
  source: string;
  confidence_score: number;
  per_100g: NutritionNumbers;
  selection_log: string[];
  matched_query: string;
};

export type NutritionAnalysisItem = {
  input: string;
  normalized_food: string;
  quantity: number;
  unit: string;
  modifiers: string[];
  preparation: string[];
  grams: number;
  estimated_nutrition: NutritionNumbers;
  range?: NutritionRange;
  confidence: ConfidenceLabel;
  confidence_score: number;
  flags: string[];
  explanation: string;
  nutrition_source: string;
  matched_food?: string | null;
  selection_log: string[];
};

export type MealAnalysis = {
  items: NutritionAnalysisItem[];
  meal_totals: NutritionNumbers;
  range?: NutritionRange;
  overall_confidence: ConfidenceLabel;
  flags: string[];
};
