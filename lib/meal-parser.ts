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

const preparationTerms = ["fried", "baked", "grilled", "breaded", "sauced", "smoked", "roasted", "bbq", "barbecue"];
const removableSizeTerms = ["large", "small", "medium"];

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

function normalizeFoodName(rawName: string) {
  let normalized = rawName.toLowerCase().trim();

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

  return normalized || rawName.toLowerCase().trim();
}

function extractDescriptors(rawName: string) {
  const lower = rawName.toLowerCase();
  const modifiers: string[] = [];
  const preparation: string[] = [];

  if (/\bbaby back\b/.test(lower)) {
    modifiers.push("baby back");
  }

  if (/\bbbq\b|\bbarbecue\b/.test(lower)) {
    modifiers.push("BBQ");
    preparation.push("bbq");
  }

  removableSizeTerms.forEach((term) => {
    if (new RegExp(`\\b${term}\\b`).test(lower)) {
      modifiers.push(term);
    }
  });

  preparationTerms.forEach((term) => {
    if ((term === "bbq" || term === "barbecue") && !/\bbbq\b|\bbarbecue\b/.test(lower)) {
      return;
    }

    if (term !== "bbq" && term !== "barbecue" && new RegExp(`\\b${term}\\b`).test(lower)) {
      preparation.push(term);
    }
  });

  return {
    modifiers,
    preparation,
  };
}

function normalizeParsedFood(item: z.infer<typeof parsedFoodSchema>): StructuredMealItem {
  const rawName = item.food_name ?? item.food ?? item.input ?? "unknown food";
  const { modifiers: extractedModifiers, preparation: extractedPreparation } = extractDescriptors(rawName);
  const quantityText = typeof item.quantity === "number" ? String(item.quantity) : item.quantity;
  const parsedQuantity = parseQuantityText(quantityText);
  const normalizedFood = normalizeFoodName(rawName);
  const explicitAmount = parseAmount(typeof item.quantity === "number" ? item.quantity : quantityText);

  return {
    input: item.input ?? `${quantityText} ${rawName}`.trim(),
    normalized_food: normalizedFood,
    base_food: normalizedFood.replace(/\bbaby back\b/g, "pork").replace(/\s+/g, " ").trim(),
    quantity: Number.isNaN(explicitAmount) ? parsedQuantity.quantity : explicitAmount,
    unit: normalizeUnit(item.unit ?? parsedQuantity.unit),
    quantity_text: quantityText,
    modifiers: unique([...(item.modifiers ?? []), ...extractedModifiers]),
    preparation: unique([...(item.preparation ?? []), ...extractedPreparation]),
    estimated_grams_hint: item.estimated_grams ?? estimateGrams(quantityText),
    notes: item.notes ?? null,
  };
}

export async function parseMealInput(rawInput: string): Promise<StructuredMealItem[]> {
  const client = getOpenAIClient();
  const model = process.env.OPENAI_MODEL || "gpt-5-mini";

  let lastError: unknown;

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const response = await client.responses.create({
        model,
        input: [
          {
            role: "system",
            content: [
              {
                type: "input_text",
                text:
                  "You extract food items from meal descriptions. Return JSON only. Prefer the shape {\"items\":[{\"input\":\"6 baby back BBQ ribs\",\"food_name\":\"baby back ribs\",\"quantity\":6,\"unit\":\"rib\",\"modifiers\":[\"BBQ\",\"baby back\"],\"preparation\":[\"bbq\"],\"estimated_grams\":270,\"notes\":null}]}. Break combo meals into distinct foods. Extract quantity as a number when possible, provide a normalized unit, keep important descriptors like baby back in food_name, and list preparation methods separately.",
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
      return items.map((item) => normalizeParsedFood(item));
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError ?? new Error("Unable to parse meal input.");
}
