"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type GoalsFormProps = {
  initialGoals: {
    goalCalories: number;
    goalProtein: number;
    goalCarbs: number;
    goalFat: number;
    goalWeight: number | null;
  };
};

export function GoalsForm({ initialGoals }: GoalsFormProps) {
  const [values, setValues] = useState({
    goalCalories: String(initialGoals.goalCalories),
    goalProtein: String(initialGoals.goalProtein),
    goalCarbs: String(initialGoals.goalCarbs),
    goalFat: String(initialGoals.goalFat),
    goalWeight: initialGoals.goalWeight ? String(initialGoals.goalWeight) : "",
  });
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function updateValue(key: keyof typeof values, nextValue: string) {
    setValues((current) => ({ ...current, [key]: nextValue }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);

    startTransition(async () => {
      const response = await fetch("/api/goals", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          goalCalories: Number(values.goalCalories),
          goalProtein: Number(values.goalProtein),
          goalCarbs: Number(values.goalCarbs),
          goalFat: Number(values.goalFat),
          goalWeight: values.goalWeight ? Number(values.goalWeight) : null,
        }),
      });

      const data = (await response.json()) as { error?: string };
      setMessage(response.ok ? "Goals updated." : data.error ?? "Couldn’t save goals.");
    });
  }

  return (
    <Card>
      <CardHeader>
        <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Goals menu</p>
        <CardTitle className="text-3xl">Edit your daily targets</CardTitle>
        <CardDescription>Keep your dashboard, weight trend, and progress views aligned with the numbers you actually care about.</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="goalCalories">Calories</Label>
            <Input id="goalCalories" type="number" value={values.goalCalories} onChange={(event) => updateValue("goalCalories", event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="goalProtein">Protein (g)</Label>
            <Input id="goalProtein" type="number" value={values.goalProtein} onChange={(event) => updateValue("goalProtein", event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="goalCarbs">Carbs (g)</Label>
            <Input id="goalCarbs" type="number" value={values.goalCarbs} onChange={(event) => updateValue("goalCarbs", event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="goalFat">Fat (g)</Label>
            <Input id="goalFat" type="number" value={values.goalFat} onChange={(event) => updateValue("goalFat", event.target.value)} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="goalWeight">Goal weight (lb)</Label>
            <Input id="goalWeight" type="number" step="0.1" value={values.goalWeight} onChange={(event) => updateValue("goalWeight", event.target.value)} />
          </div>
          <div className="md:col-span-2 flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">{message ?? "Your dashboard and weight chart update against these targets."}</p>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : "Save goals"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
