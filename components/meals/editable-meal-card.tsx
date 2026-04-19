"use client";

import { format, parseISO } from "date-fns";
import { useEffect, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatCalories, formatMacro } from "@/lib/utils";

export type EditableMealRecord = {
  id: string;
  rawInput: string;
  occurredAt: string;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
};

type EditableMealCardProps = {
  meal: EditableMealRecord;
  onSaved?: (meal: EditableMealRecord) => void;
  onDeleted?: (mealId: string) => void;
};

function toLocalDateTimeValue(value: string) {
  return format(parseISO(value), "yyyy-MM-dd'T'HH:mm");
}

export function EditableMealCard({ meal, onSaved, onDeleted }: EditableMealCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [values, setValues] = useState({
    rawInput: meal.rawInput,
    occurredAt: toLocalDateTimeValue(meal.occurredAt),
    totalCalories: String(meal.totalCalories),
    totalProtein: String(meal.totalProtein),
    totalCarbs: String(meal.totalCarbs),
    totalFat: String(meal.totalFat),
  });

  useEffect(() => {
    setValues({
      rawInput: meal.rawInput,
      occurredAt: toLocalDateTimeValue(meal.occurredAt),
      totalCalories: String(meal.totalCalories),
      totalProtein: String(meal.totalProtein),
      totalCarbs: String(meal.totalCarbs),
      totalFat: String(meal.totalFat),
    });
  }, [meal]);

  function updateValue(key: keyof typeof values, nextValue: string) {
    setValues((current) => ({ ...current, [key]: nextValue }));
  }

  function resetValues() {
    setValues({
      rawInput: meal.rawInput,
      occurredAt: toLocalDateTimeValue(meal.occurredAt),
      totalCalories: String(meal.totalCalories),
      totalProtein: String(meal.totalProtein),
      totalCarbs: String(meal.totalCarbs),
      totalFat: String(meal.totalFat),
    });
  }

  function saveMeal() {
    setError(null);
    setMessage(null);

    startTransition(async () => {
      const response = await fetch(`/api/meals/${meal.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          rawInput: values.rawInput,
          occurredAt: new Date(values.occurredAt).toISOString(),
          totalCalories: Number(values.totalCalories),
          totalProtein: Number(values.totalProtein),
          totalCarbs: Number(values.totalCarbs),
          totalFat: Number(values.totalFat),
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        meal?: EditableMealRecord;
      };

      if (!response.ok || !data.meal) {
        setError(data.error ?? "Couldn’t update meal.");
        return;
      }

      onSaved?.(data.meal);
      setMessage("Meal updated.");
      setIsEditing(false);
    });
  }

  function repromptMeal() {
    setError(null);
    setMessage(null);

    startTransition(async () => {
      const response = await fetch(`/api/meals/${meal.id}`, {
        method: "POST",
      });

      const data = (await response.json()) as {
        error?: string;
        meal?: EditableMealRecord;
      };

      if (!response.ok || !data.meal) {
        setError(data.error ?? "Couldn’t reprompt meal.");
        return;
      }

      onSaved?.(data.meal);
      setMessage("Meal re-analyzed.");
      setIsEditing(false);
    });
  }

  function removeMeal() {
    setError(null);
    setMessage(null);

    startTransition(async () => {
      const response = await fetch(`/api/meals/${meal.id}`, {
        method: "DELETE",
      });

      const data = (await response.json()) as { error?: string };

      if (!response.ok) {
        setError(data.error ?? "Couldn’t delete meal.");
        return;
      }

      onDeleted?.(meal.id);
    });
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">{format(parseISO(meal.occurredAt), "MMM d, h:mm a")}</p>
            <CardTitle className="mt-2 text-lg">{meal.rawInput}</CardTitle>
          </div>
          <Button type="button" variant={isEditing ? "secondary" : "outline"} size="sm" className="rounded-full" onClick={() => {
            if (isEditing) {
              resetValues();
              setError(null);
              setMessage(null);
            }
            setIsEditing((current) => !current);
          }}>
            {isEditing ? "Close editor" : "Edit meal"}
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-secondary/70 p-3">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Calories</p>
            <p className="mt-1 font-semibold">{formatCalories(meal.totalCalories)}</p>
          </div>
          <div className="rounded-2xl bg-secondary/70 p-3">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Protein</p>
            <p className="mt-1 font-semibold">{formatMacro(meal.totalProtein)}</p>
          </div>
          <div className="rounded-2xl bg-secondary/70 p-3">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Carbs</p>
            <p className="mt-1 font-semibold">{formatMacro(meal.totalCarbs)}</p>
          </div>
          <div className="rounded-2xl bg-secondary/70 p-3">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Fat</p>
            <p className="mt-1 font-semibold">{formatMacro(meal.totalFat)}</p>
          </div>
        </div>
      </CardHeader>

      {isEditing ? (
        <CardContent className="space-y-4 border-t bg-secondary/20 pt-5">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Saved prompt</p>
            <Textarea value={values.rawInput} onChange={(event) => updateValue("rawInput", event.target.value)} className="min-h-24" />
          </div>

          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Date and time</p>
            <Input type="datetime-local" value={values.occurredAt} onChange={(event) => updateValue("occurredAt", event.target.value)} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Calories</p>
              <Input type="number" min="0" step="1" value={values.totalCalories} onChange={(event) => updateValue("totalCalories", event.target.value)} />
            </div>
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Protein</p>
              <Input type="number" min="0" step="0.1" value={values.totalProtein} onChange={(event) => updateValue("totalProtein", event.target.value)} />
            </div>
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Carbs</p>
              <Input type="number" min="0" step="0.1" value={values.totalCarbs} onChange={(event) => updateValue("totalCarbs", event.target.value)} />
            </div>
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Fat</p>
              <Input type="number" min="0" step="0.1" value={values.totalFat} onChange={(event) => updateValue("totalFat", event.target.value)} />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">{error ?? message ?? "Edit the saved prompt, macros, and timestamp for this meal."}</p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" disabled={isPending} onClick={repromptMeal}>
                {isPending ? "Working..." : "Reprompt"}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="border-destructive/30 text-destructive hover:bg-destructive/10"
                disabled={isPending}
                onClick={removeMeal}
              >
                Delete meal
              </Button>
              <Button type="button" variant="ghost" onClick={() => {
                resetValues();
                setIsEditing(false);
                setError(null);
                setMessage(null);
              }}>
                Cancel
              </Button>
              <Button type="button" disabled={isPending} onClick={saveMeal}>
                {isPending ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </div>
        </CardContent>
      ) : null}
    </Card>
  );
}
