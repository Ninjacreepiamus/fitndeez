import { NextResponse } from "next/server";
import { z } from "zod";

import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const updateMealSchema = z.object({
  occurredAt: z.string().datetime().optional(),
  rawInput: z.string().min(3).max(600).optional(),
  totalCalories: z.number().min(0).max(10000).optional(),
  totalProtein: z.number().min(0).max(1000).optional(),
  totalCarbs: z.number().min(0).max(1000).optional(),
  totalFat: z.number().min(0).max(1000).optional(),
}).refine((value) => Object.values(value).some((entry) => entry !== undefined), {
  message: "At least one meal field must be updated.",
});

export async function PATCH(request: Request, context: { params: Promise<{ mealId: string }> }) {
  const session = await getSession();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { mealId } = await context.params;
  const body = await request.json();
  const parsed = updateMealSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "A valid meal update is required." }, { status: 400 });
  }

  const meal = await prisma.meal.findFirst({
    where: {
      id: mealId,
      userId: session.user.id,
    },
  });

  if (!meal) {
    return NextResponse.json({ error: "Meal not found." }, { status: 404 });
  }

  const updatedMeal = await prisma.meal.update({
    where: {
      id: mealId,
    },
    data: {
      ...(parsed.data.occurredAt ? { occurredAt: new Date(parsed.data.occurredAt) } : {}),
      ...(parsed.data.rawInput !== undefined ? { rawInput: parsed.data.rawInput } : {}),
      ...(parsed.data.totalCalories !== undefined ? { totalCalories: parsed.data.totalCalories } : {}),
      ...(parsed.data.totalProtein !== undefined ? { totalProtein: parsed.data.totalProtein } : {}),
      ...(parsed.data.totalCarbs !== undefined ? { totalCarbs: parsed.data.totalCarbs } : {}),
      ...(parsed.data.totalFat !== undefined ? { totalFat: parsed.data.totalFat } : {}),
    },
    include: {
      foodEntries: {
        orderBy: {
          createdAt: "asc",
        },
      },
    },
  });

  return NextResponse.json({ meal: updatedMeal });
}
