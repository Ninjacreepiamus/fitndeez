"use client";

import { format } from "date-fns";
import { useState, useTransition } from "react";

import { Input } from "@/components/ui/input";

type MealTimeEditorProps = {
  mealId: string;
  occurredAt: string;
  compact?: boolean;
};

export function MealTimeEditor({ mealId, occurredAt, compact = false }: MealTimeEditorProps) {
  const currentDate = new Date(occurredAt);
  const [value, setValue] = useState(format(currentDate, "HH:mm"));
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function updateTime(nextValue: string) {
    setValue(nextValue);
    setError(null);

    if (!nextValue) {
      return;
    }

    const [hours, minutes] = nextValue.split(":").map(Number);
    const nextDate = new Date(currentDate);
    nextDate.setHours(hours, minutes, 0, 0);

    startTransition(async () => {
      const response = await fetch(`/api/meals/${mealId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          occurredAt: nextDate.toISOString(),
        }),
      });

      if (!response.ok) {
        setError("Couldn’t update meal time.");
      }
    });
  }

  return (
    <div className="space-y-1">
      <Input
        type="time"
        value={value}
        onChange={(event) => updateTime(event.target.value)}
        className={compact ? "h-9 rounded-xl px-3 text-xs" : "h-10 rounded-xl px-3 text-sm"}
        aria-label="Edit meal time"
      />
      {isPending ? <p className="text-[11px] text-muted-foreground">Saving...</p> : null}
      {error ? <p className="text-[11px] text-destructive">{error}</p> : null}
    </div>
  );
}
