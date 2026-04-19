import { NextResponse } from "next/server";
import { z } from "zod";

import { getSession } from "@/lib/auth";
import { createMealFromText } from "@/lib/meal-service";

const mealSchema = z.object({
  text: z.string().min(3).max(600),
  occurredAt: z.string().datetime().optional(),
});

export async function POST(request: Request) {
  const session = await getSession();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = mealSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Please describe the meal you want to save." }, { status: 400 });
    }

    const meal = await createMealFromText(
      session.user.id,
      parsed.data.text,
      parsed.data.occurredAt ? new Date(parsed.data.occurredAt) : undefined,
    );

    return NextResponse.json({ meal }, { status: 201 });
  } catch (error) {
    console.error("Meal creation failed", error);
    return NextResponse.json(
      {
        error: "We couldn’t analyze that meal right now. Try again with a bit more detail.",
      },
      { status: 500 },
    );
  }
}
