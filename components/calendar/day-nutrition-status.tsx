"use client";

import { Check, ChevronDown, ChevronUp, Drumstick, Flame, Popcorn, Wheat } from "lucide-react";

import { cn } from "@/lib/utils";

type MetricStatus = "low" | "high" | "on-target";

type Goals = {
  goalCalories: number;
  goalProtein: number;
  goalCarbs: number;
  goalFat: number;
};

type Totals = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

type DayNutritionStatusProps = {
  totals: Totals;
  goals: Goals;
  compact?: boolean;
};

function getStatus(value: number, goal: number): MetricStatus {
  if (!goal) {
    return "on-target";
  }

  if (value < goal * 0.9) {
    return "low";
  }

  if (value > goal * 1.1) {
    return "high";
  }

  return "on-target";
}

function statusStyles(status: MetricStatus) {
  if (status === "on-target") {
    return "border-emerald-200 bg-emerald-100 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200";
  }

  if (status === "high") {
    return "border-amber-200 bg-amber-100 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200";
  }

  return "border-sky-200 bg-sky-100 text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/50 dark:text-sky-200";
}

function StatusIcon({ status }: { status: MetricStatus }) {
  if (status === "on-target") {
    return <Check className="size-3.5" />;
  }

  if (status === "high") {
    return <ChevronUp className="size-3.5" />;
  }

  return <ChevronDown className="size-3.5" />;
}

export function DayNutritionStatus({ totals, goals, compact = false }: DayNutritionStatusProps) {
  const metrics = [
    {
      key: "calories",
      label: "Calories",
      icon: Flame,
      value: totals.calories,
      goal: goals.goalCalories,
    },
    {
      key: "protein",
      label: "Protein",
      icon: Drumstick,
      value: totals.protein,
      goal: goals.goalProtein,
    },
    {
      key: "carbs",
      label: "Carbs",
      icon: Wheat,
      value: totals.carbs,
      goal: goals.goalCarbs,
    },
    {
      key: "fat",
      label: "Fat",
      icon: Popcorn,
      value: totals.fat,
      goal: goals.goalFat,
    },
  ] as const;

  return (
    <div className={cn("grid grid-cols-4 gap-2", compact ? "pt-2" : "pt-4")}>
      {metrics.map((metric) => {
        const status = getStatus(metric.value, metric.goal);
        const Icon = metric.icon;

        return (
          <div
            key={metric.key}
            className={cn(
              "rounded-2xl border text-center",
              compact ? "flex min-h-12 items-center justify-center px-2 py-2" : "min-h-24 px-3 py-3",
              statusStyles(status),
            )}
            title={`${metric.label}: ${Math.round(metric.value)} of ${Math.round(metric.goal)}`}
          >
            {compact ? (
              <div className="flex items-center justify-center gap-1.5">
                <Icon className="size-4" />
                <StatusIcon status={status} />
              </div>
            ) : (
              <>
                <div className="flex items-center justify-center gap-1">
                  <Icon className="size-3.5" />
                  <StatusIcon status={status} />
                </div>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em]">{metric.label}</p>
                <p className="mt-2 text-xs font-medium">
                  Logged {Math.round(metric.value)}
                </p>
                <p className="text-xs text-muted-foreground">/ {Math.round(metric.goal)}</p>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
