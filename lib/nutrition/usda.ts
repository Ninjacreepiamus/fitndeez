import { round } from "@/lib/utils";

import type {
  RankedUsdaCandidate,
  SelectedNutritionSource,
  StructuredMealItem,
  UsdaFoodCandidate,
} from "@/lib/nutrition/types";

type UsdaSearchResponse = {
  foods?: UsdaFoodCandidate[];
};

const nutrientAliases = {
  calories: ["Energy", "Energy (Atwater General Factors)"],
  protein: ["Protein"],
  carbs: ["Carbohydrate, by difference"],
  fat: ["Total lipid (fat)"],
};

const disallowedMealWords = ["combo", "platter", "meal", "rack", "full rack", "slab", "family"];
const genericBrandWords = ["restaurant", "brand", "chain"];
const knownBrandTerms = ["big mac", "mcdonald", "mcdonalds", "whopper", "burger king", "wendy", "chick fil a", "chipotle", "taco bell"];

function normalizeText(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function tokenize(value: string) {
  return normalizeText(value).split(" ").filter(Boolean);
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

function getNutrientValue(nutrients: UsdaFoodCandidate["foodNutrients"] = [], aliases: string[]) {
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

function hasExplicitBrandSignal(item: StructuredMealItem) {
  const text = normalizeText([item.input, item.normalized_food, item.base_food, ...item.modifiers].join(" "));
  return knownBrandTerms.some((term) => text.includes(normalizeText(term)));
}

function buildSearchQueries(item: StructuredMealItem) {
  const queries = new Set<string>();
  const preparation = item.preparation.join(" ").trim();
  const modifiers = item.modifiers.join(" ").trim();
  const full = [preparation, modifiers, item.normalized_food].filter(Boolean).join(" ").trim();
  const exact = [modifiers, item.normalized_food].filter(Boolean).join(" ").trim();

  if (full) {
    queries.add(full);
  }

  if (exact) {
    queries.add(exact);
  }

  queries.add(item.normalized_food);

  if (item.base_food !== item.normalized_food) {
    queries.add(item.base_food);
  }

  if (item.normalized_food.includes("baby back")) {
    queries.add("pork ribs");
  }

  if (item.normalized_food.includes("mac and cheese") || item.normalized_food.includes("macaroni and cheese")) {
    queries.add("prepared macaroni and cheese");
  }

  if (item.normalized_food.includes("onion ring")) {
    queries.add("fried onion rings");
  }

  if (item.normalized_food.includes("wing")) {
    queries.add("chicken wing");
  }

  if (item.normalized_food.includes("pizza")) {
    queries.add("cheese pizza");
  }

  if (item.normalized_food.includes("big mac")) {
    queries.add("mcdonald big mac");
    queries.add("big mac sandwich");
    queries.add("double cheeseburger");
  }

  if (item.normalized_food.includes("french fries")) {
    queries.add("french fries");
  }

  return [...queries].filter(Boolean);
}

async function searchUsdaFoods(query: string, includeBranded = false) {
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
      query,
      pageSize: 8,
      dataType: includeBranded ? ["Foundation", "SR Legacy", "Survey (FNDDS)", "Branded"] : ["Foundation", "SR Legacy", "Survey (FNDDS)"],
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`USDA lookup failed with status ${response.status}`);
  }

  const data = (await response.json()) as UsdaSearchResponse;
  return data.foods ?? [];
}

export function rankUsdaCandidates(item: StructuredMealItem, query: string, candidates: UsdaFoodCandidate[]) {
  const explicitBrandSignal = hasExplicitBrandSignal(item);

  return candidates
    .map<RankedUsdaCandidate>((candidate) => {
      const reasons: string[] = [];
      let score = similarity(query, candidate.description) * 100;
      const description = normalizeText(candidate.description);
      const descriptionTokens = tokenize(candidate.description);
      const queryTokens = tokenize(item.normalized_food);
      const brandOwner = normalizeText(candidate.brandOwner ?? "");

      reasons.push(`base similarity ${round(score, 1)}`);

      const matchedTokens = queryTokens.filter((token) => descriptionTokens.includes(token));
      score += matchedTokens.length * 6;
      if (matchedTokens.length > 0) {
        reasons.push(`matched tokens: ${matchedTokens.join(", ")}`);
      }

      const missingTokens = queryTokens.filter((token) => !descriptionTokens.includes(token));
      if (missingTokens.length > 0) {
        score -= missingTokens.length * 4;
        reasons.push(`missing tokens: ${missingTokens.join(", ")}`);
      }

      if (item.preparation.some((value) => description.includes(value.toLowerCase()))) {
        score += 10;
        reasons.push("preparation matched");
      }

      if (item.modifiers.some((value) => description.includes(value.toLowerCase()))) {
        score += 8;
        reasons.push("modifier matched");
      }

      if (!candidate.brandOwner) {
        if (explicitBrandSignal) {
          score -= 2;
          reasons.push("slightly penalized generic entry for explicit branded input");
        } else {
          score += 6;
          reasons.push("preferred generic/non-branded entry");
        }
      } else if (explicitBrandSignal) {
        score += 10;
        reasons.push("preferred branded entry because the input was explicitly branded");
      } else if (genericBrandWords.some((word) => normalizeText(candidate.brandOwner ?? "").includes(word))) {
        score -= 6;
        reasons.push("penalized restaurant/branded entry");
      } else {
        score -= 4;
        reasons.push("penalized branded entry");
      }

      if (explicitBrandSignal && knownBrandTerms.some((term) => description.includes(normalizeText(term)) || brandOwner.includes(normalizeText(term)))) {
        score += 16;
        reasons.push("explicit brand token matched");
      }

      if (
        (item.unit === "rib" || item.unit === "wing" || item.unit === "slice") &&
        disallowedMealWords.some((word) => description.includes(word))
      ) {
        score -= 45;
        reasons.push("penalized platter/rack sized result for a count-based item");
      }

      if (
        candidate.householdServingFullText &&
        normalizeText(candidate.householdServingFullText).includes(item.unit)
      ) {
        score += 8;
        reasons.push("household serving text matches unit");
      }

      if (candidate.servingSizeUnit && normalizeText(candidate.servingSizeUnit).includes(item.unit)) {
        score += 6;
        reasons.push("serving size unit matches");
      }

      if (candidate.foodCategory && normalizeText(candidate.foodCategory).includes("restaurant")) {
        if (explicitBrandSignal) {
          score += 3;
          reasons.push("restaurant-style category is acceptable for an explicit branded item");
        } else {
          score -= 8;
          reasons.push("penalized restaurant-style category");
        }
      }

      return {
        candidate,
        score: round(score, 2),
        query,
        reasons,
      };
    })
    .sort((left, right) => right.score - left.score);
}

export async function selectUsdaNutritionSource(item: StructuredMealItem): Promise<SelectedNutritionSource | null> {
  const queries = buildSearchQueries(item);
  const ranked: RankedUsdaCandidate[] = [];
  const includeBranded = hasExplicitBrandSignal(item);

  for (const query of queries) {
    const candidates = await searchUsdaFoods(query, includeBranded);
    ranked.push(...rankUsdaCandidates(item, query, candidates));
  }

  if (ranked.length === 0) {
    return null;
  }

  const best = ranked[0];
  const topLog = ranked.slice(0, 5).map((entry, index) => {
    return `${index + 1}. ${entry.candidate.description} [${entry.score}] via "${entry.query}" because ${entry.reasons.join("; ")}`;
  });

  if (best.score < 35) {
    return null;
  }

  const nutrients = best.candidate.foodNutrients ?? [];

  return {
    name: best.candidate.description,
    source: `USDA FDC ${best.candidate.fdcId}`,
    confidence_score: round(Math.min(best.score / 100, 0.99), 2),
    matched_query: best.query,
    selection_log: topLog,
    per_100g: {
      calories: round(getNutrientValue(nutrients, nutrientAliases.calories), 1),
      protein_g: round(getNutrientValue(nutrients, nutrientAliases.protein), 1),
      carbs_g: round(getNutrientValue(nutrients, nutrientAliases.carbs), 1),
      fat_g: round(getNutrientValue(nutrients, nutrientAliases.fat), 1),
    },
  };
}
