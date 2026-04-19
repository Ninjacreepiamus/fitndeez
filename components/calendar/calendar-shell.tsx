"use client";

import {
  addDays,
  addMonths,
  addWeeks,
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  set,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
} from "date-fns";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  LineChart,
  Rows3,
  SunMedium,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { DayNutritionStatus } from "@/components/calendar/day-nutrition-status";
import { MealTimeEditor } from "@/components/calendar/meal-time-editor";
import { WeightEntryEditor } from "@/components/calendar/weight-entry-editor";
import { WeightTrendChart } from "@/components/calendar/weight-trend-chart";
import { EditableMealCard, type EditableMealRecord } from "@/components/meals/editable-meal-card";
import { AddMealForm } from "@/components/meals/add-meal-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateKeyFromDate, storedDateToDateKey } from "@/lib/date-keys";
import { cn, formatCalories, formatWeight } from "@/lib/utils";

type MealRecord = {
  id: string;
  rawInput: string;
  occurredAt: string;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
};

type WeightLogRecord = {
  id: string;
  date: string;
  dateKey?: string;
  weight: number;
};

type GoalsRecord = {
  goalCalories: number;
  goalProtein: number;
  goalCarbs: number;
  goalFat: number;
  goalWeight: number | null;
};

type CalendarView = "day" | "week" | "month";

type CalendarShellProps = {
  initialMeals: MealRecord[];
  initialWeightLogs: WeightLogRecord[];
  goals: GoalsRecord;
  initialDate: string;
  initialView?: CalendarView;
};

const viewOptions: Array<{ value: CalendarView; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { value: "day", label: "Day", icon: SunMedium },
  { value: "week", label: "Week", icon: Rows3 },
  { value: "month", label: "Month", icon: LayoutGrid },
];

function rangeFor(date: Date, view: CalendarView) {
  if (view === "day") {
    return { start: startOfDay(date), end: endOfDay(date) };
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

function daysForRange(start: Date, end: Date) {
  const days: Date[] = [];
  let cursor = start;

  while (cursor <= end) {
    days.push(new Date(cursor));
    cursor = addDays(cursor, 1);
  }

  return days;
}

function getWeightTone(weight: number | null, goalWeight: number | null) {
  if (weight === null || goalWeight === null) {
    return {
      className: "border-border bg-secondary/70 text-secondary-foreground",
      icon: null,
      deltaLabel: null,
    };
  }

  const delta = weight - goalWeight;
  const distance = Math.abs(delta);

  if (distance <= 2) {
    return {
      className: "border-emerald-600 bg-emerald-600 text-white",
      icon: <Check className="size-3.5" />,
      deltaLabel: "On target",
    };
  }

  if (distance <= 5) {
    return {
      className:
        "border-emerald-200 bg-emerald-100 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200",
      icon: null,
      deltaLabel: `${delta > 0 ? "+" : ""}${delta.toFixed(1)} lb`,
    };
  }

  if (distance <= 10) {
    return {
      className:
        "border-yellow-200 bg-yellow-100 text-yellow-900 dark:border-yellow-900/60 dark:bg-yellow-950/50 dark:text-yellow-200",
      icon: null,
      deltaLabel: `${delta > 0 ? "+" : ""}${delta.toFixed(1)} lb`,
    };
  }

  return {
    className:
      "border-red-200 bg-red-100 text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200",
    icon: null,
    deltaLabel: `${delta > 0 ? "+" : ""}${delta.toFixed(1)} lb`,
  };
}

function formatDayKey(value: Date | string) {
  return format(typeof value === "string" ? parseISO(value) : value, "yyyy-MM-dd");
}

function toSelectedMealTimestamp(day: Date) {
  const now = new Date();
  return set(day, {
    hours: now.getHours(),
    minutes: now.getMinutes(),
    seconds: 0,
    milliseconds: 0,
  }).toISOString();
}

export function CalendarShell({
  initialMeals,
  initialWeightLogs,
  goals,
  initialDate,
  initialView = "month",
}: CalendarShellProps) {
  const [selectedDate, setSelectedDate] = useState(() => parseISO(initialDate));
  const [view, setView] = useState<CalendarView>(initialView);
  const [meals, setMeals] = useState(initialMeals);
  const [weightLogs, setWeightLogs] = useState(initialWeightLogs);
  const [loading, setLoading] = useState(false);
  const [showWeightChart, setShowWeightChart] = useState(true);
  const latestRequestRef = useRef(0);

  const range = useMemo(() => rangeFor(selectedDate, view), [selectedDate, view]);
  const days = useMemo(() => daysForRange(range.start, range.end), [range]);
  const rangeKey = useMemo(() => `${view}:${range.start.toISOString()}:${range.end.toISOString()}`, [range.end, range.start, view]);

  useEffect(() => {
    async function loadCalendarData() {
      const requestId = latestRequestRef.current + 1;
      latestRequestRef.current = requestId;
      setLoading(true);

      const mealParams = new URLSearchParams({
        from: range.start.toISOString(),
        to: range.end.toISOString(),
      });

      const [mealResponse, weightResponse] = await Promise.all([
        fetch(`/api/meals?${mealParams.toString()}`),
        fetch("/api/weights"),
      ]);

      const mealData = (await mealResponse.json()) as { meals: MealRecord[] };
      const weightData = (await weightResponse.json()) as { weightLogs: WeightLogRecord[] };

      if (requestId !== latestRequestRef.current) {
        return;
      }

      setMeals(mealData.meals ?? []);
      setWeightLogs(weightData.weightLogs ?? []);
      setLoading(false);
    }

    loadCalendarData();
  }, [rangeKey, selectedDate, view, range.end, range.start]);

  const mealsByDate = useMemo(() => {
    return meals.reduce<Record<string, MealRecord[]>>((accumulator, meal) => {
      const key = formatDayKey(meal.occurredAt);
      accumulator[key] = accumulator[key] ?? [];
      accumulator[key].push(meal);
      return accumulator;
    }, {});
  }, [meals]);

  const weightsByDate = useMemo(() => {
    return weightLogs.reduce<Record<string, WeightLogRecord>>((accumulator, weightLog) => {
      accumulator[weightLog.dateKey ?? storedDateToDateKey(weightLog.date)] = weightLog;
      return accumulator;
    }, {});
  }, [weightLogs]);

  const dailyTotals = useMemo(() => {
    return Object.fromEntries(
      Object.entries(mealsByDate).map(([dayKey, dayMeals]) => [
        dayKey,
        dayMeals.reduce(
          (accumulator, meal) => ({
            calories: accumulator.calories + meal.totalCalories,
            protein: accumulator.protein + meal.totalProtein,
            carbs: accumulator.carbs + meal.totalCarbs,
            fat: accumulator.fat + meal.totalFat,
          }),
          { calories: 0, protein: 0, carbs: 0, fat: 0 },
        ),
      ]),
    );
  }, [mealsByDate]);

  function shift(direction: "prev" | "next") {
    if (view === "day") {
      setSelectedDate((current) => (direction === "prev" ? subDays(current, 1) : addDays(current, 1)));
      return;
    }

    if (view === "week") {
      setSelectedDate((current) => (direction === "prev" ? subWeeks(current, 1) : addWeeks(current, 1)));
      return;
    }

    setSelectedDate((current) => (direction === "prev" ? subMonths(current, 1) : addMonths(current, 1)));
  }

  function jumpToToday() {
    setSelectedDate(new Date());
    setView("day");
  }

  function handleWeightSaved(day: Date, nextWeightLog: WeightLogRecord | null) {
    const key = formatDateKeyFromDate(day);

    setWeightLogs((current) => {
      const remaining = current.filter((entry) => (entry.dateKey ?? storedDateToDateKey(entry.date)) !== key);
      return nextWeightLog ? [...remaining, nextWeightLog].sort((left, right) => left.date.localeCompare(right.date)) : remaining;
    });
  }

  function handleMealSaved(meal: MealRecord | EditableMealRecord) {
    setMeals((current) => [...current.filter((entry) => entry.id !== meal.id), meal].sort((left, right) => left.occurredAt.localeCompare(right.occurredAt)));
  }

  function handleMealDeleted(mealId: string) {
    setMeals((current) => current.filter((entry) => entry.id !== mealId));
  }

  function openDay(day: Date) {
    setSelectedDate(new Date(day));
    setView("day");
  }

  function renderWeightBadge(day: Date, large = false) {
    const weightLog = weightsByDate[formatDayKey(day)] ?? null;

    if (!weightLog) {
      return (
        <div className={cn("rounded-2xl border px-3 py-2 text-center text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground", large ? "min-h-16" : "")}>
          No weigh-in
        </div>
      );
    }

    const tone = getWeightTone(weightLog.weight, goals.goalWeight);

    return (
      <div className={cn("rounded-2xl border px-3 py-2", tone.className)}>
        <div className="flex items-center justify-center gap-1 text-sm font-semibold">
          {tone.icon}
          <span>{formatWeight(weightLog.weight)}</span>
        </div>
        {tone.deltaLabel ? <p className="mt-1 text-center text-[10px] uppercase tracking-[0.18em]">{tone.deltaLabel}</p> : null}
      </div>
    );
  }

  function renderMealList(day: Date, compact = false) {
    const entries = mealsByDate[formatDayKey(day)] ?? [];

    if (entries.length === 0) {
      return compact ? <p className="text-xs text-muted-foreground">No meals logged.</p> : <p className="text-sm text-muted-foreground">No meals logged.</p>;
    }

    if (!compact) {
      return (
        <div className="space-y-3">
          {entries.map((meal) => (
            <EditableMealCard key={meal.id} meal={meal} onSaved={handleMealSaved} onDeleted={handleMealDeleted} />
          ))}
        </div>
      );
    }

    return (
      <div className="space-y-2">
        {entries.map((meal) => (
          <div key={meal.id} className="rounded-2xl border bg-background/70 p-3">
            <div className="space-y-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{meal.rawInput}</p>
                <p className="text-xs text-muted-foreground">{formatCalories(meal.totalCalories)}</p>
              </div>
              <div className="flex items-center justify-between gap-3 text-[11px] text-muted-foreground">
                <span>{format(parseISO(meal.occurredAt), "h:mm a")}</span>
                <span>Meal logged</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Meal calendar</p>
            <CardTitle className="mt-2 flex items-center gap-2 text-3xl">
              <CalendarDays className="size-6 text-primary" />
              {view === "month"
                ? format(selectedDate, "MMMM yyyy")
                : view === "week"
                  ? `${format(range.start, "MMM d")} - ${format(range.end, "MMM d")}`
                  : format(selectedDate, "MMMM d, yyyy")}
            </CardTitle>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-full bg-secondary p-1">
              {viewOptions.map((option) => (
                <Button
                  key={option.value}
                  type="button"
                  variant={view === option.value ? "default" : "ghost"}
                  size="sm"
                  className="rounded-full"
                  onClick={() => setView(option.value)}
                >
                  <option.icon className="size-4" />
                  {option.label}
                </Button>
              ))}
            </div>
            <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={jumpToToday}>
              Today
            </Button>
            <Button type="button" variant={showWeightChart ? "default" : "outline"} size="sm" className="rounded-full" onClick={() => setShowWeightChart((current) => !current)}>
              <LineChart className="size-4" />
              {showWeightChart ? "Hide chart" : "Show chart"}
            </Button>
            <Button type="button" variant="outline" size="icon" className="rounded-full" onClick={() => shift("prev")}>
              <ChevronLeft className="size-4" />
            </Button>
            <Button type="button" variant="outline" size="icon" className="rounded-full" onClick={() => shift("next")}>
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </CardHeader>
      </Card>

      {showWeightChart ? <WeightTrendChart logs={weightLogs} goalWeight={goals.goalWeight} /> : null}

      {loading ? <p className="text-sm text-muted-foreground">Loading meals and weigh-ins...</p> : null}

      {view === "month" ? (
        <div className="grid grid-cols-7 gap-3">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label) => (
            <p key={label} className="px-2 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              {label}
            </p>
          ))}
          {days.map((day) => {
            const entries = mealsByDate[formatDayKey(day)] ?? [];

            return (
              <button key={day.toISOString()} type="button" onClick={() => openDay(day)} className="text-left">
                <Card className={cn("transition hover:-translate-y-0.5 hover:shadow-md", !isSameMonth(day, selectedDate) && "border-dashed opacity-60")}>
                  <CardContent className="space-y-3 p-3">
                    <div className="flex items-center justify-between">
                      <p className={isSameDay(day, new Date()) ? "font-semibold text-primary" : "text-sm"}>{format(day, "d")}</p>
                      {entries.length > 0 ? <Badge>{entries.length}</Badge> : null}
                    </div>
                    {renderWeightBadge(day)}
                    <div className="space-y-2">
                      {entries.slice(0, 2).map((meal) => (
                        <div key={meal.id} className="rounded-xl bg-secondary/60 p-2">
                          <p className="truncate text-xs font-medium">{meal.rawInput}</p>
                          <p className="mt-1 text-[11px] text-muted-foreground">{format(parseISO(meal.occurredAt), "h:mm a")}</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </button>
            );
          })}
        </div>
      ) : null}

      {view === "week" ? (
        <div className="grid gap-4 lg:grid-cols-7">
          {days.map((day) => {
            const totals = dailyTotals[formatDayKey(day)] ?? { calories: 0, protein: 0, carbs: 0, fat: 0 };

            return (
              <Card key={day.toISOString()} className="overflow-hidden">
                <CardHeader className="space-y-3 pb-3">
                  <button type="button" className="text-left" onClick={() => openDay(day)}>
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{format(day, "EEE")}</p>
                    <CardTitle className="text-lg">{format(day, "d")}</CardTitle>
                  </button>
                  <div className="space-y-1 text-sm">
                    <p className="font-medium text-foreground">
                      Weight: {weightsByDate[formatDayKey(day)] ? formatWeight(weightsByDate[formatDayKey(day)].weight) : "No weigh-in"}
                    </p>
                    <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                      {mealsByDate[formatDayKey(day)]?.length ?? 0} meals logged
                    </p>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {renderMealList(day, true)}
                  <DayNutritionStatus totals={totals} goals={goals} compact />
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}

      {view === "day" ? (
        <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
          <Card>
            <CardHeader className="space-y-4">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">{format(selectedDate, "EEEE")}</p>
                <CardTitle className="text-2xl">{format(selectedDate, "MMMM d, yyyy")}</CardTitle>
              </div>
              <WeightEntryEditor
                key={formatDayKey(selectedDate)}
                date={selectedDate.toISOString()}
                dateKey={formatDateKeyFromDate(selectedDate)}
                weight={weightsByDate[formatDayKey(selectedDate)]?.weight ?? null}
                onSaved={(nextWeightLog) => handleWeightSaved(selectedDate, nextWeightLog)}
              />
              <DayNutritionStatus
                totals={dailyTotals[formatDayKey(selectedDate)] ?? { calories: 0, protein: 0, carbs: 0, fat: 0 }}
                goals={goals}
              />
            </CardHeader>
            <CardContent className="space-y-4">{renderMealList(selectedDate)}</CardContent>
          </Card>

          <div className="space-y-6">
            <AddMealForm
              compact
              occurredAt={toSelectedMealTimestamp(selectedDate)}
              title={`Add a meal for ${format(selectedDate, "MMMM d")}`}
              description="This saves the meal directly to the selected calendar day. You can fine-tune the time after saving."
              submitLabel="Add meal to this day"
              placeholder="Chicken wrap, Greek yogurt, and a banana..."
              onSaved={handleMealSaved}
            />

            <Card>
              <CardHeader>
                <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Daily snapshot</p>
                <CardTitle className="text-2xl">Quick read</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>The weight entry only lives on day view, so week and month stay fast to scan.</p>
                <p>The bottom status row compares the day against your goal with a 10% buffer.</p>
                <p>Tap any meal time to fine-tune when you actually ate.</p>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}
    </div>
  );
}
