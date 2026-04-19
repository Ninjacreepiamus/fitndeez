import { NextResponse } from "next/server";
import { startOfDay } from "date-fns";
import { z } from "zod";

import { getSession } from "@/lib/auth";
import { normalizeDateKey, storedDateToDateKey } from "@/lib/date-keys";
import { prisma } from "@/lib/prisma";
import { deleteWeightLog, upsertWeightLog } from "@/lib/weights";

const weightSchema = z.object({
  date: z.string().optional(),
  dateKey: z.string().optional(),
  weight: z.number().min(70).max(700).nullable(),
}).refine((value) => value.dateKey || value.date, {
  message: "A valid day is required.",
});

export async function GET(request: Request) {
  const session = await getSession();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const weightLogs = await prisma.weightLog.findMany({
    where: {
      userId: session.user.id,
      ...(from || to
        ? {
            date: {
              ...(from ? { gte: startOfDay(new Date(from)) } : {}),
              ...(to ? { lte: startOfDay(new Date(to)) } : {}),
            },
          }
        : {}),
    },
    orderBy: {
      date: "asc",
    },
  });

  return NextResponse.json({ weightLogs });
}

export async function PATCH(request: Request) {
  const session = await getSession();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = weightSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Please enter a realistic daily weight." }, { status: 400 });
  }

  let dateKey: string;
  try {
    dateKey = normalizeDateKey(parsed.data.dateKey ?? parsed.data.date ?? "");
  } catch {
    return NextResponse.json({ error: "Invalid date." }, { status: 400 });
  }

  if (parsed.data.weight === null) {
    await deleteWeightLog(session.user.id, dateKey);
    return NextResponse.json({ weightLog: null });
  }

  const weightLog = await upsertWeightLog(session.user.id, dateKey, parsed.data.weight);
  return NextResponse.json({
    weightLog: {
      ...weightLog,
      dateKey: storedDateToDateKey(weightLog.date),
    },
  });
}
