"use client";

import { subDays } from "date-fns";
import { format, parseISO } from "date-fns";
import { useMemo, useState } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatWeight, round } from "@/lib/utils";

type WeightLogRecord = {
  id: string;
  date: string;
  weight: number;
};

type WeightTrendChartProps = {
  logs: WeightLogRecord[];
  goalWeight: number | null;
};

const rangeOptions = [
  { label: "30D", days: 30 },
  { label: "90D", days: 90 },
  { label: "1Y", days: 365 },
  { label: "All", days: null },
] as const;

export function WeightTrendChart({ logs, goalWeight }: WeightTrendChartProps) {
  const [rangeLabel, setRangeLabel] = useState<(typeof rangeOptions)[number]["label"]>("90D");

  const filteredLogs = useMemo(() => {
    const option = rangeOptions.find((item) => item.label === rangeLabel);

    if (!option || option.days === null || logs.length === 0) {
      return logs;
    }

    const cutoff = subDays(new Date(), option.days);
    return logs.filter((log) => parseISO(log.date) >= cutoff);
  }, [logs, rangeLabel]);

  const chart = useMemo(() => {
    if (filteredLogs.length === 0) {
      return null;
    }

    const width = 1000;
    const height = 320;
    const paddingX = 28;
    const paddingTop = 20;
    const paddingBottom = 42;
    const weights = filteredLogs.map((log) => log.weight);
    const domainMin = Math.min(...weights, goalWeight ?? Number.POSITIVE_INFINITY);
    const domainMax = Math.max(...weights, goalWeight ?? Number.NEGATIVE_INFINITY);
    const span = Math.max(domainMax - domainMin, 1);
    const min = domainMin - span * 0.12;
    const max = domainMax + span * 0.12;
    const innerWidth = width - paddingX * 2;
    const innerHeight = height - paddingTop - paddingBottom;

    const points = filteredLogs.map((log, index) => {
      const x = paddingX + (filteredLogs.length === 1 ? innerWidth / 2 : (innerWidth / (filteredLogs.length - 1)) * index);
      const y = paddingTop + ((max - log.weight) / (max - min || 1)) * innerHeight;

      return {
        ...log,
        x,
        y,
      };
    });

    const linePath = points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
    const areaPath = `${linePath} L ${points[points.length - 1].x} ${height - paddingBottom} L ${points[0].x} ${height - paddingBottom} Z`;
    const goalY =
      goalWeight === null ? null : paddingTop + ((max - goalWeight) / (max - min || 1)) * innerHeight;

    return { width, height, paddingX, paddingBottom, points, linePath, areaPath, goalY };
  }, [filteredLogs, goalWeight]);

  const first = filteredLogs[0];
  const last = filteredLogs[filteredLogs.length - 1];
  const change = first && last ? round(last.weight - first.weight, 1) : 0;
  const towardsGoal = goalWeight === null || !last ? null : round(last.weight - goalWeight, 1);

  return (
    <Card className="overflow-hidden border-primary/10">
      <CardHeader className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Weight trend</p>
          <CardTitle className="mt-2 text-2xl">Your progress over time</CardTitle>
          <CardDescription>
            A stock-style line for daily weigh-ins, with your goal weight pinned as the target.
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          {rangeOptions.map((option) => (
            <Button
              key={option.label}
              type="button"
              size="sm"
              variant={rangeLabel === option.label ? "default" : "outline"}
              className="rounded-full"
              onClick={() => setRangeLabel(option.label)}
            >
              {option.label}
            </Button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {last ? (
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-2xl bg-secondary/70 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Latest</p>
              <p className="mt-1 text-xl font-semibold">{formatWeight(last.weight)}</p>
            </div>
            <div className="rounded-2xl bg-secondary/70 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Change</p>
              <p className="mt-1 flex items-center gap-2 text-xl font-semibold">
                {change <= 0 ? <TrendingDown className="size-4 text-primary" /> : <TrendingUp className="size-4 text-accent" />}
                {change > 0 ? "+" : ""}
                {formatWeight(change).replace(" lb", "")} lb
              </p>
            </div>
            <div className="rounded-2xl bg-secondary/70 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Distance to goal</p>
              <p className="mt-1 text-xl font-semibold">{towardsGoal === null ? "Add goal weight" : `${towardsGoal > 0 ? "+" : ""}${towardsGoal} lb`}</p>
            </div>
          </div>
        ) : null}

        {chart ? (
          <div className="rounded-[1.8rem] border bg-gradient-to-b from-secondary/40 to-background p-4">
            <svg viewBox={`0 0 ${chart.width} ${chart.height}`} className="h-72 w-full" role="img" aria-label="Weight trend chart">
              <defs>
                <linearGradient id="weight-area" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0.03" />
                </linearGradient>
              </defs>
              <line
                x1={chart.paddingX}
                x2={chart.width - chart.paddingX}
                y1={chart.height - chart.paddingBottom}
                y2={chart.height - chart.paddingBottom}
                stroke="hsl(var(--border))"
                strokeWidth="2"
              />
              {chart.goalY !== null ? (
                <line
                  x1={chart.paddingX}
                  x2={chart.width - chart.paddingX}
                  y1={chart.goalY}
                  y2={chart.goalY}
                  stroke="hsl(var(--accent))"
                  strokeDasharray="10 10"
                  strokeWidth="3"
                />
              ) : null}
              <path d={chart.areaPath} fill="url(#weight-area)" />
              <path d={chart.linePath} fill="none" stroke="hsl(var(--primary))" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
              {chart.points.map((point) => (
                <circle key={point.id} cx={point.x} cy={point.y} r="5.5" fill="hsl(var(--background))" stroke="hsl(var(--primary))" strokeWidth="3" />
              ))}
              <text x={chart.paddingX} y={chart.height - 10} fill="hsl(var(--muted-foreground))" fontSize="24">
                {format(parseISO(filteredLogs[0].date), "MMM d")}
              </text>
              <text x={chart.width - chart.paddingX} y={chart.height - 10} fill="hsl(var(--muted-foreground))" fontSize="24" textAnchor="end">
                {format(parseISO(filteredLogs[filteredLogs.length - 1].date), "MMM d")}
              </text>
              {chart.goalY !== null && goalWeight !== null ? (
                <text x={chart.width - chart.paddingX} y={chart.goalY - 10} fill="hsl(var(--accent))" fontSize="24" textAnchor="end">
                  Goal {formatWeight(goalWeight)}
                </text>
              ) : null}
            </svg>
          </div>
        ) : (
          <div className="rounded-[1.8rem] border border-dashed bg-secondary/30 p-6 text-sm text-muted-foreground">
            Add a few daily weigh-ins from the calendar to see your trend line come to life.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
