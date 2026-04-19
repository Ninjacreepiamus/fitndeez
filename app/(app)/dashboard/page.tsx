import Link from "next/link";
import { CalendarDays, Flame, Goal, Salad, SlidersHorizontal } from "lucide-react";

import { MealCard } from "@/components/meal-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { getDashboardData } from "@/lib/dashboard";
import { requireUser } from "@/lib/auth";
import { formatCalories, formatMacro, formatWeight, round } from "@/lib/utils";

export default async function DashboardPage() {
  const user = await requireUser();
  const { todayMeals, todayTotals, goals } = await getDashboardData(user.id);

  const cards = [
    {
      title: "Calories",
      value: formatCalories(todayTotals.calories),
      goalValue: formatCalories(goals.goalCalories),
      progress: (todayTotals.calories / goals.goalCalories) * 100,
      indicatorClassName: "bg-[hsl(var(--chart-calories))]",
      icon: Flame,
    },
    {
      title: "Protein",
      value: formatMacro(todayTotals.protein),
      goalValue: formatMacro(goals.goalProtein),
      progress: (todayTotals.protein / goals.goalProtein) * 100,
      indicatorClassName: "bg-[hsl(var(--chart-protein))]",
      icon: Goal,
    },
    {
      title: "Carbs",
      value: formatMacro(todayTotals.carbs),
      goalValue: formatMacro(goals.goalCarbs),
      progress: (todayTotals.carbs / goals.goalCarbs) * 100,
      indicatorClassName: "bg-[hsl(var(--chart-carbs))]",
      icon: Salad,
    },
    {
      title: "Fat",
      value: formatMacro(todayTotals.fat),
      goalValue: formatMacro(goals.goalFat),
      progress: (todayTotals.fat / goals.goalFat) * 100,
      indicatorClassName: "bg-[hsl(var(--chart-fat))]",
      icon: Flame,
    },
  ];

  return (
    <div className="space-y-6">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <Card key={card.title}>
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">{card.title}</p>
                <card.icon className="size-4 text-primary" />
              </div>
              <CardTitle>{card.value}</CardTitle>
              <CardDescription>{round(card.progress, 0)}% of daily target</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Progress value={card.progress} indicatorClassName={card.indicatorClassName} />
              <p className="text-sm font-medium text-muted-foreground">
                {card.value} / {card.goalValue}
              </p>
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
        <div className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Today’s meals</p>
              <h2 className="text-3xl">Your daily log</h2>
            </div>
            <div className="flex gap-2">
              <Link href="/calendar">
                <Button variant="outline">
                  <CalendarDays className="size-4" />
                  Calendar
                </Button>
              </Link>
              <Link href="/meals/new">
                <Button>Add meal</Button>
              </Link>
            </div>
          </div>

          {todayMeals.length > 0 ? (
            todayMeals.map((meal) => <MealCard key={meal.id} meal={meal} />)
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>No meals logged yet.</CardTitle>
                <CardDescription>Start with breakfast, a snack, or anything you can describe in plain English.</CardDescription>
              </CardHeader>
              <CardContent>
                <Link href="/meals/new">
                  <Button>Log your first meal</Button>
                </Link>
              </CardContent>
            </Card>
          )}
        </div>

        <Card>
          <CardHeader>
            <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Goals menu</p>
            <CardTitle className="text-2xl">Targets at a glance</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-secondary/70 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Calories</p>
                <p className="mt-1 font-semibold text-foreground">{formatCalories(goals.goalCalories)}</p>
              </div>
              <div className="rounded-2xl bg-secondary/70 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Protein</p>
                <p className="mt-1 font-semibold text-foreground">{formatMacro(goals.goalProtein)}</p>
              </div>
              <div className="rounded-2xl bg-secondary/70 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Carbs</p>
                <p className="mt-1 font-semibold text-foreground">{formatMacro(goals.goalCarbs)}</p>
              </div>
              <div className="rounded-2xl bg-secondary/70 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Fat</p>
                <p className="mt-1 font-semibold text-foreground">{formatMacro(goals.goalFat)}</p>
              </div>
            </div>
            {goals.goalWeight ? (
              <div className="rounded-2xl bg-secondary/70 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Goal weight</p>
                <p className="mt-1 font-semibold text-foreground">{formatWeight(goals.goalWeight)}</p>
              </div>
            ) : null}
            <Link href="/goals">
              <Button variant="secondary" className="w-full">
                <SlidersHorizontal className="size-4" />
                Edit goals
              </Button>
            </Link>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
