import { NextResponse } from "next/server";
import { z } from "zod";

import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const goalsSchema = z.object({
  goalCalories: z.number().min(800).max(6000),
  goalProtein: z.number().min(20).max(400),
  goalCarbs: z.number().min(20).max(600),
  goalFat: z.number().min(10).max(250),
  goalWeight: z.number().min(70).max(700).nullable(),
});

export async function GET() {
  const session = await getSession();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const goals = await prisma.user.findUniqueOrThrow({
    where: { id: session.user.id },
    select: {
      goalCalories: true,
      goalProtein: true,
      goalCarbs: true,
      goalFat: true,
      goalWeight: true,
    },
  });

  return NextResponse.json({ goals });
}

export async function PATCH(request: Request) {
  const session = await getSession();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = goalsSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Please enter realistic daily goals." }, { status: 400 });
  }

  const goals = await prisma.user.update({
    where: {
      id: session.user.id,
    },
    data: parsed.data,
    select: {
      goalCalories: true,
      goalProtein: true,
      goalCarbs: true,
      goalFat: true,
      goalWeight: true,
    },
  });

  return NextResponse.json({ goals });
}
