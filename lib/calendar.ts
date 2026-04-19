import {
  addDays,
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";

import { prisma } from "@/lib/prisma";

export type CalendarView = "day" | "week" | "month";

export function getCalendarRange(date: Date, view: CalendarView) {
  if (view === "day") {
    return {
      start: startOfDay(date),
      end: endOfDay(date),
    };
  }

  if (view === "week") {
    return {
      start: startOfWeek(date, { weekStartsOn: 0 }),
      end: endOfWeek(date, { weekStartsOn: 0 }),
    };
  }

  return {
    start: startOfWeek(startOfMonth(date), { weekStartsOn: 0 }),
    end: endOfWeek(endOfMonth(date), { weekStartsOn: 0 }),
  };
}

export async function getCalendarMeals(userId: string, date: Date, view: CalendarView) {
  const range = getCalendarRange(date, view);

  const meals = await prisma.meal.findMany({
    where: {
      userId,
      occurredAt: {
        gte: range.start,
        lte: range.end,
      },
    },
    orderBy: {
      occurredAt: "asc",
    },
    include: {
      foodEntries: {
        orderBy: {
          createdAt: "asc",
        },
      },
    },
  });

  return { meals, range };
}

export function buildCalendarDays(start: Date, end: Date) {
  const days: Date[] = [];
  let cursor = start;

  while (cursor <= end) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }

  return days;
}

export function groupMealsByDate<T extends { occurredAt: Date }>(meals: T[]) {
  return meals.reduce<Record<string, T[]>>((accumulator, meal) => {
    const key = format(meal.occurredAt, "yyyy-MM-dd");
    accumulator[key] = accumulator[key] ?? [];
    accumulator[key].push(meal);
    return accumulator;
  }, {});
}
