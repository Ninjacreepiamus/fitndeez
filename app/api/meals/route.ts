import { NextResponse } from "next/server";
import { endOfDay, startOfDay } from "date-fns";

import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const session = await getSession();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const meals = await prisma.meal.findMany({
    where: {
      userId: session.user.id,
      ...(from && to
        ? {
            occurredAt: {
              gte: startOfDay(new Date(from)),
              lte: endOfDay(new Date(to)),
            },
          }
        : {}),
    },
    orderBy: {
      occurredAt: "desc",
    },
    include: {
      foodEntries: {
        orderBy: {
          createdAt: "asc",
        },
      },
    },
  });

  return NextResponse.json({ meals });
}
