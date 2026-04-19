import { format } from "date-fns";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCalories, formatMacro } from "@/lib/utils";

type MealCardProps = {
  meal: {
    id: string;
    rawInput: string;
    occurredAt: Date;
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
    }>;
  };
};

export function MealCard({ meal }: MealCardProps) {
  return (
    <Card className="animate-rise">
      <CardHeader className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">{format(meal.occurredAt, "h:mm a")}</p>
            <CardTitle className="mt-2 text-lg">{meal.rawInput}</CardTitle>
          </div>
          <Badge className="bg-accent/15 text-accent-foreground dark:text-foreground">{formatCalories(meal.totalCalories)}</Badge>
        </div>
        <div className="grid grid-cols-3 gap-2 text-sm">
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
      <CardContent className="space-y-3">
        {meal.foodEntries.map((entry) => (
          <div key={entry.id} className="rounded-2xl border bg-background/60 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium capitalize">{entry.name}</p>
                <p className="text-sm text-muted-foreground">{entry.quantity}</p>
              </div>
              <p className="text-sm font-medium text-muted-foreground">{formatCalories(entry.calories)}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
