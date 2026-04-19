import { dateKeyToStoredDate } from "@/lib/date-keys";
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

export async function upsertWeightLog(userId: string, dateKey: string, weight: number) {
  const storedDate = dateKeyToStoredDate(dateKey);

  const existing = await prisma.weightLog.findFirst({
    where: {
      userId,
      date: {
        gte: new Date(Date.UTC(storedDate.getUTCFullYear(), storedDate.getUTCMonth(), storedDate.getUTCDate(), 0, 0, 0, 0)),
        lt: new Date(Date.UTC(storedDate.getUTCFullYear(), storedDate.getUTCMonth(), storedDate.getUTCDate() + 1, 0, 0, 0, 0)),
      },
    },
  });

  if (existing) {
    return prisma.weightLog.update({
      where: {
        id: existing.id,
      },
      data: {
        date: storedDate,
        weight,
      },
    });
  }

  return prisma.weightLog.create({
    data: {
      userId,
      date: storedDate,
      weight,
    },
  });
}

export async function deleteWeightLog(userId: string, dateKey: string) {
  const storedDate = dateKeyToStoredDate(dateKey);

  return prisma.weightLog.deleteMany({
    where: {
      userId,
      date: {
        gte: new Date(Date.UTC(storedDate.getUTCFullYear(), storedDate.getUTCMonth(), storedDate.getUTCDate(), 0, 0, 0, 0)),
        lt: new Date(Date.UTC(storedDate.getUTCFullYear(), storedDate.getUTCMonth(), storedDate.getUTCDate() + 1, 0, 0, 0, 0)),
      },
    },
  });
}
