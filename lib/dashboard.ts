import { endOfDay, startOfDay, subDays } from "date-fns";

import { prisma } from "@/lib/prisma";
import { sumMeals } from "@/lib/meal-service";

export async function getDashboardData(userId: string, date = new Date()) {
  const [todayMeals, recentMeals, goals] = await Promise.all([
    prisma.meal.findMany({
      where: {
        userId,
        occurredAt: {
          gte: startOfDay(date),
          lte: endOfDay(date),
        },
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
    }),
    prisma.meal.findMany({
      where: {
        userId,
        occurredAt: {
          gte: startOfDay(subDays(date, 14)),
        },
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
    }),
    prisma.user.findUniqueOrThrow({
      where: {
        id: userId,
      },
      select: {
        goalCalories: true,
        goalProtein: true,
        goalCarbs: true,
        goalFat: true,
        goalWeight: true,
      },
    }),
  ]);

  return {
    todayMeals,
    todayTotals: sumMeals(todayMeals),
    recentMeals,
    goals,
  };
}
