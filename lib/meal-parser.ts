import { z } from "zod";

import { getOpenAIClient } from "@/lib/openai";
import { estimateGrams } from "@/lib/quantity";

const parsedFoodSchema = z.object({
  food: z.string().min(1),
  quantity: z.string().min(1),
  estimatedGrams: z.number().min(1).max(3000).nullable().optional(),
  notes: z.string().nullable().optional(),
});

const parsedMealSchema = z.object({
  items: z.array(parsedFoodSchema).min(1).max(12),
});

const parsedMealArraySchema = z.array(parsedFoodSchema).min(1).max(12);

export type ParsedFood = z.infer<typeof parsedFoodSchema> & {
  estimatedGrams: number;
};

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

export async function parseMealInput(rawInput: string): Promise<ParsedFood[]> {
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
                  "You extract food items from meal descriptions. Return JSON only. Prefer the shape {\"items\":[{\"food\":\"...\",\"quantity\":\"...\",\"estimatedGrams\":123,\"notes\":null}]}. Break combo meals into distinct foods. If quantity is vague, infer a practical household estimate. Use null when estimatedGrams is unknown.",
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

      return items.map((item) => ({
        ...item,
        estimatedGrams: item.estimatedGrams ?? estimateGrams(item.quantity),
      }));
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError ?? new Error("Unable to parse meal input.");
}
