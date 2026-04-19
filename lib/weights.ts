import { startOfDay } from "date-fns";

import { prisma } from "@/lib/prisma";

export async function getWeightLogs(userId: string) {
  return prisma.weightLog.findMany({
    where: {
      userId,
    },
    orderBy: {
      date: "asc",
    },
  });
}

export async function upsertWeightLog(userId: string, date: Date, weight: number) {
  const normalizedDate = startOfDay(date);

  return prisma.weightLog.upsert({
    where: {
      userId_date: {
        userId,
        date: normalizedDate,
      },
    },
    update: {
      weight,
    },
    create: {
      userId,
      date: normalizedDate,
      weight,
    },
  });
}

export async function deleteWeightLog(userId: string, date: Date) {
  const normalizedDate = startOfDay(date);

  return prisma.weightLog.deleteMany({
    where: {
      userId,
      date: normalizedDate,
    },
  });
}
