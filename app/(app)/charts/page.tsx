import { WeightTrendChart } from "@/components/calendar/weight-trend-chart";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { getUserGoals } from "@/lib/goals";
import { getWeightLogs } from "@/lib/weights";

export default async function ChartsPage() {
  const user = await requireUser();
  const [goals, weightLogs] = await Promise.all([getUserGoals(user.id), getWeightLogs(user.id)]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Progress charts</p>
        <h1 className="text-3xl">Your trend lines</h1>
      </div>

      <WeightTrendChart
        logs={weightLogs.map((weightLog) => ({
          id: weightLog.id,
          date: weightLog.date.toISOString(),
          weight: weightLog.weight,
        }))}
        goalWeight={goals.goalWeight}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">How to use this view</CardTitle>
          <CardDescription>
            Keep the calendar focused on daily logging and use charts when you want the bigger picture.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>Log weight in the calendar day view and it will flow here automatically.</p>
          <p>Your goal weight appears as a target line so you can judge progress over time instead of day to day noise.</p>
        </CardContent>
      </Card>
    </div>
  );
}
