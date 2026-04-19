import { GoalsForm } from "@/components/goals/goals-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { getUserGoals } from "@/lib/goals";

export default async function GoalsPage() {
  const user = await requireUser();
  const goals = await getUserGoals(user.id);

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
      <GoalsForm initialGoals={goals} />
      <Card>
        <CardHeader>
          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">How goals work</p>
          <CardTitle className="text-2xl">Tune your dashboard to your plan</CardTitle>
          <CardDescription>
            Adjusting goals updates the dashboard progress bars immediately and gives your weight chart a visible finish line.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>Use Calories for broad pacing and macros for body-composition targets.</p>
          <p>Protein works well as the anchor. Carbs and fats can flex around your training style.</p>
          <p>Adding a goal weight draws a target line on your trend chart so you can see how your daily weigh-ins are tracking over time.</p>
        </CardContent>
      </Card>
    </div>
  );
}
