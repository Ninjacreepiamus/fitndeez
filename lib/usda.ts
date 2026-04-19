import { round } from "@/lib/utils";

type UsdaSearchResponse = {
  foods?: Array<{
    fdcId: number;
    description: string;
    brandOwner?: string;
    foodNutrients?: Array<{
      nutrientName?: string;
      value?: number;
    }>;
  }>;
};

type UsdaFood = NonNullable<UsdaSearchResponse["foods"]>[number];

const nutrientAliases = {
  calories: ["Energy", "Energy (Atwater General Factors)"],
  protein: ["Protein"],
  carbs: ["Carbohydrate, by difference"],
  fat: ["Total lipid (fat)"],
};

export type NutritionMatch = {
  name: string;
  source: string;
  confidence: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

function normalizeText(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function bigrams(value: string) {
  const source = ` ${normalizeText(value)} `;
  const pairs: string[] = [];

  for (let index = 0; index < source.length - 1; index += 1) {
    pairs.push(source.slice(index, index + 2));
  }

  return pairs;
}

function similarity(left: string, right: string) {
  const leftPairs = bigrams(left);
  const rightPairs = bigrams(right);
  const rightCounts = new Map<string, number>();

  for (const pair of rightPairs) {
    rightCounts.set(pair, (rightCounts.get(pair) ?? 0) + 1);
  }

  let overlap = 0;
  for (const pair of leftPairs) {
    const count = rightCounts.get(pair) ?? 0;
    if (count > 0) {
      overlap += 1;
      rightCounts.set(pair, count - 1);
    }
  }

  return (2 * overlap) / (leftPairs.length + rightPairs.length || 1);
}

function getNutrientValue(
  nutrients: UsdaFood["foodNutrients"] = [],
  aliases: string[],
) {
  for (const nutrient of nutrients) {
    if (!nutrient.nutrientName) {
      continue;
    }

    if (aliases.includes(nutrient.nutrientName)) {
      return nutrient.value ?? 0;
    }
  }

  return 0;
}

export async function lookupNutrition(food: string, grams: number): Promise<NutritionMatch | null> {
  const apiKey = process.env.USDA_API_KEY;

  if (!apiKey) {
    throw new Error("USDA_API_KEY is missing.");
  }

  const endpoint = new URL("https://api.nal.usda.gov/fdc/v1/foods/search");
  endpoint.searchParams.set("api_key", apiKey);

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Api-Key": apiKey,
    },
    body: JSON.stringify({
      query: food,
      pageSize: 5,
      dataType: ["Foundation", "SR Legacy", "Survey (FNDDS)"],
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`USDA lookup failed with status ${response.status}`);
  }

  const data = (await response.json()) as UsdaSearchResponse;
  const candidates = data.foods ?? [];

  if (candidates.length === 0) {
    return null;
  }

  const best = [...candidates]
    .map((candidate) => ({
      candidate,
      score: similarity(food, candidate.description),
    }))
    .sort((left, right) => right.score - left.score)[0];

  const nutrients = best.candidate.foodNutrients ?? [];
  const gramsRatio = grams / 100;

  return {
    name: best.candidate.description,
    source: `USDA FDC ${best.candidate.fdcId}`,
    confidence: round(best.score, 2),
    calories: round(getNutrientValue(nutrients, nutrientAliases.calories) * gramsRatio, 1),
    protein: round(getNutrientValue(nutrients, nutrientAliases.protein) * gramsRatio, 1),
    carbs: round(getNutrientValue(nutrients, nutrientAliases.carbs) * gramsRatio, 1),
    fat: round(getNutrientValue(nutrients, nutrientAliases.fat) * gramsRatio, 1),
  };
}
