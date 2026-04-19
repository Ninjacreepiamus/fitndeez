import { format } from "date-fns";

import { MealCard } from "@/components/meal-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getDashboardData } from "@/lib/dashboard";
import { requireUser } from "@/lib/auth";

export default async function HistoryPage() {
  const user = await requireUser();
  const { recentMeals } = await getDashboardData(user.id);

  const groups = recentMeals.reduce<Record<string, typeof recentMeals>>((accumulator, meal) => {
    const key = format(meal.occurredAt, "yyyy-MM-dd");
    accumulator[key] = accumulator[key] ?? [];
    accumulator[key].push(meal);
    return accumulator;
  }, {});

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Meal history</p>
        <h1 className="text-3xl">Previous logs by date</h1>
      </div>

      {Object.keys(groups).length > 0 ? (
        Object.entries(groups).map(([date, meals]) => (
          <section key={date} className="space-y-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                {format(meals[0].occurredAt, "EEEE, MMMM d")}
              </p>
            </div>
            <div className="space-y-4">
              {meals.map((meal) => (
                <MealCard key={meal.id} meal={meal} />
              ))}
            </div>
          </section>
        ))
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>No history yet</CardTitle>
            <CardDescription>Your saved meals will start appearing here after you log them.</CardDescription>
          </CardHeader>
          <CardContent />
        </Card>
      )}
    </div>
  );
}
