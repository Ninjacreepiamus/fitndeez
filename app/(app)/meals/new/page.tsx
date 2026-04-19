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
            The parser works with vague phrasing, but rough amounts make the USDA match and macro totals better.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <p>Good: “6 oz salmon, 1 cup jasmine rice, side salad with ranch.”</p>
          <p>Still works: “some fries and a cheeseburger.”</p>
          <p>If a nutrition match is missing, the meal still saves so you can keep the logging flow moving.</p>
        </CardContent>
      </Card>
    </div>
  );
}
