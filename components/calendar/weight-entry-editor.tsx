"use client";

import { useEffect, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type WeightLogRecord = {
  id: string;
  date: string;
  dateKey?: string;
  weight: number;
};

type WeightEntryEditorProps = {
  date: string;
  dateKey: string;
  weight: number | null;
  compact?: boolean;
  onSaved?: (nextWeightLog: WeightLogRecord | null) => void;
};

export function WeightEntryEditor({ date, dateKey, weight, compact = false, onSaved }: WeightEntryEditorProps) {
  const [value, setValue] = useState(weight ? String(weight) : "");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setValue(weight ? String(weight) : "");
    setMessage(null);
  }, [date, weight]);

  function saveWeight() {
    setMessage(null);

    startTransition(async () => {
      const response = await fetch("/api/weights", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          date,
          dateKey,
          weight: value.trim() ? Number(value) : null,
        }),
      });

      const data = (await response.json()) as { error?: string; weightLog?: WeightLogRecord | null };

      if (!response.ok) {
        setMessage(data.error ?? "Couldn’t save weight.");
        return;
      }

      setMessage(value.trim() ? "Saved." : "Cleared.");
      onSaved?.(data.weightLog ?? null);
    });
  }

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <Input
          type="number"
          step="0.1"
          inputMode="decimal"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="lb"
          className="h-8 rounded-full bg-background"
        />
        <Button type="button" size="sm" className="rounded-full px-3" disabled={isPending} onClick={saveWeight}>
          {isPending ? "..." : "Save"}
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-[1.6rem] border bg-card/80 p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Daily weigh-in</p>
          <p className="mt-1 text-sm text-muted-foreground">Track one scale reading for this day. Leave it blank to clear it.</p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <Input
            type="number"
            step="0.1"
            inputMode="decimal"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Weight in lb"
            className="h-11 min-w-0 rounded-full sm:w-44"
          />
          <Button type="button" className="rounded-full px-5" disabled={isPending} onClick={saveWeight}>
            {isPending ? "Saving..." : "Save weight"}
          </Button>
        </div>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{message ?? "A clean daily trend works better than multiple entries."}</p>
    </div>
  );
}
