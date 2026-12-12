import { useState } from "react";
import { ChartNoAxesColumn } from "lucide-react";
import { HABIT_COLOR_CONFIG } from "@/constants/colors";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { HabitHeatmap, type HeatmapProps } from "@/components/HabitHeatmap";
import { HabitDetails } from "@/features/insights/HabitDetails";

export function HabitCard(props: HeatmapProps) {
  const { habit, history, today } = props;
  const [open, setOpen] = useState(false);
  const palette = HABIT_COLOR_CONFIG[habit.color];
  const counts = Array.from(history.values());
  const reached = counts.filter(value => value >= (habit.targetPerDay ?? 1)).length;
  return (
    <Card className="habit-history min-w-0 overflow-hidden">
      <CardHeader data-slot="card-header" className="max-sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex min-w-0 items-center gap-3 text-xl font-semibold [overflow-wrap:anywhere]">
            <span aria-hidden="true" className="size-4 shrink-0 rounded-full" style={{ backgroundColor: palette.hex }} />
            {habit.name}
          </CardTitle>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline" aria-label={`Details for ${habit.name}`}>
                <ChartNoAxesColumn /> Details
              </Button>
            </DialogTrigger>
            {open && <HabitDetails habit={habit} today={today} />}
          </Dialog>
        </div>
        <CardDescription>
          {habit.archived && "Archived · "}{counts.reduce((sum, count) => sum + count, 0)} check-ins · Daily target met on {reached} {reached === 1 ? "day" : "days"}
        </CardDescription>
      </CardHeader>
      <CardContent data-slot="card-content" className="max-sm:px-4 max-sm:pb-4">
        <HabitHeatmap {...props} />
      </CardContent>
    </Card>
  );
}
