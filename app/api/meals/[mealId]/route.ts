import { NextResponse } from "next/server";
import { z } from "zod";

import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const updateMealSchema = z.object({
  occurredAt: z.string().datetime(),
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
    return NextResponse.json({ error: "A valid meal timestamp is required." }, { status: 400 });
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
      occurredAt: new Date(parsed.data.occurredAt),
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
