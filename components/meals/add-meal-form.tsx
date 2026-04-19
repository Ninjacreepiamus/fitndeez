"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { formatCalories, formatMacro } from "@/lib/utils";

type MealApiResponse = {
  meal: {
    id: string;
    rawInput: string;
    occurredAt: string;
    totalCalories: number;
    totalProtein: number;
    totalCarbs: number;
    totalFat: number;
    foodEntries: Array<{
      id: string;
      name: string;
      quantity: string;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      nutritionSource: string | null;
    }>;
  };
};

type AddMealFormProps = {
  occurredAt?: string;
  compact?: boolean;
  title?: string;
  description?: string;
  submitLabel?: string;
  placeholder?: string;
  onSaved?: (meal: MealApiResponse["meal"]) => void;
};

export function AddMealForm({
  occurredAt,
  compact = false,
  title = "Describe your meal like you’d text a friend.",
  description = "Example: chicken bowl with white rice, black beans, salsa, and a protein shake.",
  submitLabel = "Save meal",
  placeholder = "Turkey sandwich with cheddar, apple slices, and a latte...",
  onSaved,
}: AddMealFormProps) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<MealApiResponse["meal"] | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!text.trim()) {
      return;
    }

    setLoading(true);
    setError(null);

    const response = await fetch("/api/meal", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text, occurredAt }),
    });

    const data = (await response.json()) as { error?: string; meal?: MealApiResponse["meal"] };

    setLoading(false);

    if (!response.ok || !data.meal) {
      setError(data.error ?? "Something went wrong while analyzing your meal.");
      return;
    }

    setResult(data.meal);
    onSaved?.(data.meal);
    setText("");
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Natural language logging</p>
          <CardTitle className="text-2xl">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <Textarea
              name="meal"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={placeholder}
              className={compact ? "min-h-28" : undefined}
            />
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading ? "Analyzing and saving..." : submitLabel}
            </Button>
          </form>
        </CardContent>
      </Card>

      {result && !compact ? (
        <Card className="animate-rise">
          <CardHeader>
            <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Saved meal</p>
            <CardTitle>{result.rawInput}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl bg-secondary/70 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Calories</p>
                <p className="mt-1 font-semibold">{formatCalories(result.totalCalories)}</p>
              </div>
              <div className="rounded-2xl bg-secondary/70 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Protein</p>
                <p className="mt-1 font-semibold">{formatMacro(result.totalProtein)}</p>
              </div>
              <div className="rounded-2xl bg-secondary/70 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Carbs</p>
                <p className="mt-1 font-semibold">{formatMacro(result.totalCarbs)}</p>
              </div>
              <div className="rounded-2xl bg-secondary/70 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Fat</p>
                <p className="mt-1 font-semibold">{formatMacro(result.totalFat)}</p>
              </div>
            </div>

            <div className="space-y-3">
              {result.foodEntries.map((entry) => (
                <div key={entry.id} className="rounded-2xl border bg-background/70 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium capitalize">{entry.name}</p>
                      <p className="text-sm text-muted-foreground">{entry.quantity}</p>
                    </div>
                    <p className="text-sm font-medium">{formatCalories(entry.calories)}</p>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    P {formatMacro(entry.protein)} • C {formatMacro(entry.carbs)} • F {formatMacro(entry.fat)}
                  </p>
                  {entry.nutritionSource ? (
                    <p className="mt-2 text-xs text-muted-foreground">Source: {entry.nutritionSource}</p>
                  ) : null}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
