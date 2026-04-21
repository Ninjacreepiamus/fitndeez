import { z } from "zod";

import { getOpenAIClient } from "@/lib/openai";
import { estimateGrams, normalizeUnit, parseAmount, parseQuantityText } from "@/lib/nutrition/units";
import type { StructuredMealItem } from "@/lib/nutrition/types";

const parsedFoodSchema = z.object({
  input: z.string().min(1).optional(),
  food_name: z.string().min(1).optional(),
  food: z.string().min(1).optional(),
  quantity: z.union([z.string().min(1), z.number().positive()]),
  unit: z.string().min(1).nullable().optional(),
  modifiers: z.array(z.string()).optional(),
  preparation: z.array(z.string()).optional(),
  estimated_grams: z.number().min(1).max(3000).nullable().optional(),
  notes: z.string().nullable().optional(),
});

const parsedMealSchema = z.object({
  items: z.array(parsedFoodSchema).min(1).max(12),
});

const parsedMealArraySchema = z.array(parsedFoodSchema).min(1).max(12);

const preparationTerms = [
  "fried",
  "baked",
  "grilled",
  "breaded",
  "battered",
  "sauced",
  "smoked",
  "roasted",
  "bbq",
  "barbecue",
];
const removableSizeTerms = ["large", "small", "medium"];
const modifierTerms = [
  "baby back",
  "boneless",
  "buffalo",
  "bbq",
  "barbecue",
  "spicy",
  "cheesy",
  "plain",
  "extra sauce",
  ...removableSizeTerms,
];
const countSensitiveTerms = ["rib", "wing", "ring", "slice", "strip", "link", "patty", "piece"];
const vagueServingUnits = new Set(["serving", "bowl", "plate", "scoop", "handful"]);

const MEAL_PARSER_BASE_INSTRUCTIONS = `
You are a precision nutrition meal parser.

Your job is to convert a free-text meal description into structured food items for downstream nutrition estimation.
Return JSON only and do not include markdown, prose, or explanations outside the JSON payload.

Output schema:
{"items":[{"input":"","food_name":"","quantity":0,"unit":"","modifiers":[],"preparation":[],"estimated_grams":null,"notes":null}]}

Hard rules:
- Parse the meal into the smallest useful set of foods without inventing foods the user did not mention.
- Preserve important food identity words in food_name when they matter for nutrition matching:
  baby back ribs, onion rings, mac and cheese, chicken breast, white rice, black beans, french fries.
- Extract quantity as a number whenever possible.
- Convert written fractions and mixed numbers to numeric form:
  "three quarters" -> 0.75, "1 1/2" -> 1.5.
- Use a normalized singular unit whenever possible:
  cup, tbsp, tsp, oz, lb, gram, piece, slice, ring, rib, wing, strip, link, patty, bowl, scoop, plate, serving.
- Keep count-based foods as count-based units.
  Example: 6 baby back BBQ ribs -> quantity 6, unit "rib". Do not convert ribs into servings or pounds.
- Put size/style descriptors in modifiers:
  large, small, medium, baby back, buffalo, BBQ, boneless, cheesy.
- Put cooking/preparation methods in preparation:
  fried, baked, grilled, roasted, smoked, breaded, battered, sauced, bbq.
- For mixed dishes that are explicitly separated by commas, "with", "plus", or clear coordination, split them into separate items.
- For foods that are genuinely one dish, keep them together.
  Example: "mac and cheese" stays one item.
- Do not estimate calories or macros.
- estimated_grams should be a conservative portion hint only when the portion is vague or the unit is bowl/plate/scoop/serving. Otherwise it can be null.
- If something is ambiguous, make the most realistic everyday assumption and briefly explain it in notes.

Examples:
Input: "I had 3/4 cup of mac and cheese, with three large onion rings and 6 baby back BBQ ribs"
Output:
{"items":[
  {"input":"3/4 cup of mac and cheese","food_name":"mac and cheese","quantity":0.75,"unit":"cup","modifiers":[],"preparation":[],"estimated_grams":null,"notes":null},
  {"input":"three large onion rings","food_name":"onion rings","quantity":3,"unit":"ring","modifiers":["large"],"preparation":["fried"],"estimated_grams":null,"notes":"Assumed typical fried onion rings."},
  {"input":"6 baby back BBQ ribs","food_name":"baby back ribs","quantity":6,"unit":"rib","modifiers":["BBQ","baby back"],"preparation":["bbq"],"estimated_grams":null,"notes":"Kept rib count as individual ribs, not servings."}
]}

Input: "chicken bowl with rice and beans"
Output:
{"items":[
  {"input":"chicken","food_name":"chicken","quantity":1,"unit":"serving","modifiers":[],"preparation":[],"estimated_grams":140,"notes":"Serving size inferred from bowl context."},
  {"input":"rice","food_name":"rice","quantity":1,"unit":"serving","modifiers":[],"preparation":[],"estimated_grams":160,"notes":"Serving size inferred from bowl context."},
  {"input":"beans","food_name":"beans","quantity":1,"unit":"serving","modifiers":[],"preparation":[],"estimated_grams":120,"notes":"Serving size inferred from bowl context."}
]}

Input: "8 buffalo wings"
Output:
{"items":[
  {"input":"8 buffalo wings","food_name":"chicken wings","quantity":8,"unit":"wing","modifiers":["buffalo"],"preparation":["fried","sauced"],"estimated_grams":null,"notes":"Assumed standard buffalo-style wings."}
]}

Input: "I had a BigMac and medium fry"
Output:
{"items":[
  {"input":"a BigMac","food_name":"Big Mac","quantity":1,"unit":"serving","modifiers":[],"preparation":[],"estimated_grams":220,"notes":"Assumed one standard McDonald's Big Mac sandwich."},
  {"input":"medium fry","food_name":"french fries","quantity":1,"unit":"serving","modifiers":["medium"],"preparation":["fried"],"estimated_grams":117,"notes":"Assumed a medium order of fries."}
]}
`.trim();

function parseJsonPayload(outputText: string) {
  const trimmed = outputText.trim();
  const normalized = trimmed
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");

  const payload = JSON.parse(normalized);
  const objectResult = parsedMealSchema.safeParse(payload);

  if (objectResult.success) {
    return objectResult.data.items;
  }

  const arrayResult = parsedMealArraySchema.safeParse(payload);

  if (arrayResult.success) {
    return arrayResult.data;
  }

  throw new Error("OpenAI returned JSON that did not match the meal schema.");
}

function unique(values: Array<string | undefined>) {
  return [...new Set(values.map((value) => value?.trim()).filter(Boolean) as string[])];
}

function normalizeFoodText(value: string) {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\bbigmac\b/g, "big mac")
    .replace(/\bmac\s*n\s*cheese\b/g, "mac and cheese")
    .replace(/\bmacaroni\s*&\s*cheese\b/g, "mac and cheese")
    .replace(/\bmac\s*&\s*cheese\b/g, "mac and cheese")
    .replace(/\bbabyback\b/g, "baby back")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hydrateFoodName(rawName: string, contextText: string, modifiers: string[]) {
  let hydrated = normalizeFoodText(rawName);
  const context = normalizeFoodText(contextText);
  const lowerModifiers = modifiers.map((modifier) => modifier.toLowerCase());

  if ((hydrated === "rib" || hydrated === "ribs") && (context.includes("baby back") || lowerModifiers.includes("baby back"))) {
    hydrated = "baby back ribs";
  }

  if ((hydrated === "wing" || hydrated === "wings") && context.includes("buffalo")) {
    hydrated = "chicken wings";
  }

  if (hydrated === "fries") {
    hydrated = "french fries";
  }

  if (hydrated === "fry") {
    hydrated = "french fries";
  }

  if (hydrated === "macaroni and cheese") {
    hydrated = "mac and cheese";
  }

  if (hydrated === "big mac" || hydrated === "big mac burger" || hydrated === "big mac sandwich") {
    hydrated = "big mac";
  }

  return hydrated;
}

function deriveBaseFood(normalizedFood: string) {
  if (normalizedFood.includes("big mac")) {
    return "burger";
  }

  if (normalizedFood.includes("baby back")) {
    return normalizedFood.replace(/\bbaby back\b/g, "pork").replace(/\s+/g, " ").trim();
  }

  return normalizedFood;
}

function normalizeFoodName(rawName: string, contextText: string, modifiers: string[]) {
  let normalized = hydrateFoodName(rawName, contextText, modifiers);

  normalized = normalized.replace(/\b(bbq|barbecue)\b/g, "").replace(/\s+/g, " ").trim();
  removableSizeTerms.forEach((term) => {
    normalized = normalized.replace(new RegExp(`\\b${term}\\b`, "g"), "").replace(/\s+/g, " ").trim();
  });
  preparationTerms.forEach((term) => {
    if (term === "bbq" || term === "barbecue") {
      return;
    }

    normalized = normalized.replace(new RegExp(`\\b${term}\\b`, "g"), "").replace(/\s+/g, " ").trim();
  });

  return normalized || normalizeFoodText(rawName);
}

function extractDescriptors(rawText: string) {
  const lower = rawText.toLowerCase();
  const modifiers: string[] = [];
  const preparation: string[] = [];

  modifierTerms.forEach((term) => {
    if (new RegExp(`\\b${term}\\b`).test(lower)) {
      modifiers.push(term === "bbq" || term === "barbecue" ? "BBQ" : term);
    }
  });

  preparationTerms.forEach((term) => {
    if ((term === "bbq" || term === "barbecue") && !/\bbbq\b|\bbarbecue\b/.test(lower)) {
      return;
    }

    if (term !== "bbq" && term !== "barbecue" && new RegExp(`\\b${term}\\b`).test(lower)) {
      preparation.push(term);
    }

    if ((term === "bbq" || term === "barbecue") && /\bbbq\b|\bbarbecue\b/.test(lower)) {
      preparation.push("bbq");
    }
  });

  return {
    modifiers,
    preparation,
  };
}

function coerceEstimatedGrams(item: z.infer<typeof parsedFoodSchema>, unit: string, quantityText: string) {
  if (typeof item.estimated_grams === "number" && Number.isFinite(item.estimated_grams)) {
    return item.estimated_grams;
  }

  if (vagueServingUnits.has(unit)) {
    return estimateGrams(quantityText);
  }

  return null;
}

export function normalizeParsedFood(item: z.infer<typeof parsedFoodSchema>): StructuredMealItem {
  const rawName = item.food_name ?? item.food ?? item.input ?? "unknown food";
  const descriptorSource = [rawName, item.input, item.notes].filter(Boolean).join(" ");
  const providedModifiers = item.modifiers ?? [];
  const { modifiers: extractedModifiers, preparation: extractedPreparation } = extractDescriptors(descriptorSource);
  const quantityText = typeof item.quantity === "number" ? String(item.quantity) : item.quantity;
  const parsedQuantity = parseQuantityText(quantityText);
  const mergedModifiers = unique([...providedModifiers, ...extractedModifiers]);
  const normalizedFood = normalizeFoodName(rawName, descriptorSource, mergedModifiers);
  const explicitAmount = parseAmount(typeof item.quantity === "number" ? item.quantity : quantityText);
  const unit = normalizeUnit(item.unit ?? parsedQuantity.unit);

  return {
    input: item.input ?? `${quantityText} ${rawName}`.trim(),
    normalized_food: normalizedFood,
    base_food: deriveBaseFood(normalizedFood),
    quantity: Number.isNaN(explicitAmount) ? parsedQuantity.quantity : explicitAmount,
    unit,
    quantity_text: quantityText,
    modifiers: mergedModifiers,
    preparation: unique([...(item.preparation ?? []), ...extractedPreparation]),
    estimated_grams_hint: coerceEstimatedGrams(item, unit, quantityText),
    notes: item.notes ?? null,
  };
}

function looksLikeCollapsedMultiFood(rawInput: string, items: StructuredMealItem[]) {
  if (items.length !== 1) {
    return false;
  }

  const lowerInput = normalizeFoodText(rawInput);
  const item = items[0];
  const lowerItemInput = normalizeFoodText(item.input);

  if (/\bwith\b|,|\bplus\b/.test(lowerInput) && (/,|\bwith\b|\bplus\b/.test(lowerItemInput) || item.unit === "serving")) {
    return true;
  }

  return false;
}

export function shouldRetryMealParsingResult(rawInput: string, items: StructuredMealItem[]) {
  if (items.length === 0) {
    return true;
  }

  if (items.every((item) => item.normalized_food === "unknown food")) {
    return true;
  }

  const countSensitiveInput = countSensitiveTerms.some((term) => new RegExp(`\\b${term}s?\\b`, "i").test(rawInput));
  const countSensitiveServing = items.some((item) => item.unit === "serving" && countSensitiveTerms.some((term) => item.normalized_food.includes(term)));
  if (countSensitiveInput && countSensitiveServing) {
    return true;
  }

  return looksLikeCollapsedMultiFood(rawInput, items);
}

function buildMealParserInstructions(attempt: number) {
  if (attempt === 1) {
    return MEAL_PARSER_BASE_INSTRUCTIONS;
  }

  return `${MEAL_PARSER_BASE_INSTRUCTIONS}

Retry guidance:
- The previous parse was invalid or too coarse.
- Do not collapse multiple foods into one vague item.
- Do not use "serving" for ribs, wings, rings, slices, strips, links, patties, or pieces when the count is visible.
- Keep mixed-dish identity terms like "mac and cheese" intact.
`.trim();
}

export async function parseMealInput(rawInput: string): Promise<StructuredMealItem[]> {
  const client = getOpenAIClient();
  const model = process.env.OPENAI_NUTRITION_MODEL || "gpt-5.4";

  let lastError: unknown;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await client.responses.create({
        model,
        input: [
          {
            role: "system",
            content: [
              {
                type: "input_text",
                text: buildMealParserInstructions(attempt),
              },
            ],
          },
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: rawInput,
              },
            ],
          },
        ],
        text: {
          format: {
            type: "json_object",
          },
        },
      });

      const outputText = response.output_text;

      if (!outputText) {
        throw new Error("OpenAI returned an empty response.");
      }

      const items = parseJsonPayload(outputText);
      const normalizedItems = items.map((item) => normalizeParsedFood(item));

      if (shouldRetryMealParsingResult(rawInput, normalizedItems)) {
        throw new Error("OpenAI returned a coarse parse that did not preserve enough meal structure.");
      }

      return normalizedItems;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError ?? new Error("Unable to parse meal input.");
}
