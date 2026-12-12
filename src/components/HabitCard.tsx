import { Flame } from "lucide-react";
import type { Habit } from "@/db/database.type";
import { streaksForDays } from "@/db/time";
import { HABIT_COLOR_CONFIG } from "@/constants/colors";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { HabitHeatmap } from "@/components/HabitHeatmap";

type HabitCardProps = {
  habit: Habit;
  history: Map<string, number>;
  start: string;
  today: string;
};

export function HabitCard({ habit, history, start, today }: HabitCardProps) {
  const { current, longest } = streaksForDays(history.keys(), today);
  const palette = HABIT_COLOR_CONFIG[habit.color];
  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader>
        <CardTitle className="flex items-center gap-3 text-xl font-semibold [overflow-wrap:anywhere]">
          <span
            aria-hidden="true"
            className="size-4 shrink-0 rounded-full ring-1 ring-foreground/20"
            style={{ backgroundColor: palette.hex }}
          />
          {habit.name}
        </CardTitle>
        <CardDescription className="flex flex-wrap items-center gap-3 text-sm">
          <span className="flex items-center gap-1 text-foreground">
            <Flame className="size-4 text-orange-500" />
            {current ? `${current} day streak` : "No active streak"}
          </span>
          <span>Longest streak {longest} {longest === 1 ? "day" : "days"}</span>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <HabitHeatmap
          history={history}
          start={start}
          today={today}
          hex={palette.hex}
          target={habit.targetPerDay ?? 1}
        />
      </CardContent>
    </Card>
  );
}
