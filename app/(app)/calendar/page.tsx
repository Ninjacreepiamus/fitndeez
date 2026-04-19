import { format } from "date-fns";

import { CalendarShell } from "@/components/calendar/calendar-shell";
import { getCalendarMeals } from "@/lib/calendar";
import { requireUser } from "@/lib/auth";
import { getUserGoals } from "@/lib/goals";
import { getWeightLogs } from "@/lib/weights";

export default async function CalendarPage() {
  const user = await requireUser();
  const today = new Date();
  const [{ meals }, goals, weightLogs] = await Promise.all([
    getCalendarMeals(user.id, today, "month"),
    getUserGoals(user.id),
    getWeightLogs(user.id),
  ]);

  return (
    <CalendarShell
      initialMeals={meals.map((meal) => ({
        id: meal.id,
        rawInput: meal.rawInput,
        occurredAt: meal.occurredAt.toISOString(),
        totalCalories: meal.totalCalories,
        totalProtein: meal.totalProtein,
        totalCarbs: meal.totalCarbs,
        totalFat: meal.totalFat,
      }))}
      initialWeightLogs={weightLogs.map((weightLog) => ({
        id: weightLog.id,
        date: weightLog.date.toISOString(),
        weight: weightLog.weight,
      }))}
      goals={goals}
      initialDate={format(today, "yyyy-MM-dd'T'HH:mm:ssxxx")}
    />
  );
}
