import { AddMealForm } from "@/components/meals/add-meal-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function AddMealPage() {
  return (
    <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
      <AddMealForm />
      <Card>
        <CardHeader>
          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Tips for better accuracy</p>
          <CardTitle className="text-2xl">Describe portions if you know them.</CardTitle>
          <CardDescription>
            The estimator works with vague phrasing, but rough amounts make the macro totals better.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <p>Good: “6 oz salmon, 1 cup jasmine rice, side salad with ranch.”</p>
          <p>Still works: “some fries and a cheeseburger.”</p>
          <p>Uncertain estimates include ranges and assumptions so you can adjust them later.</p>
        </CardContent>
      </Card>
    </div>
  );
}
