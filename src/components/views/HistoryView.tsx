import { useMemo } from "react";
import { useHabits, useLocalDay, useTicks } from "@/hooks/useDB";
import { localDayISO } from "@/db/time";
import { HabitCard } from "@/components/HabitCard";
import { HabitCardSkeleton } from "@/components/HabitCardSkeleton";
import { NoHabitsPlaceholder } from "@/components/NoHabitsPlaceholder";

type HistoryProps = {
  onCreateRequest: () => void;
  period: "week" | "year";
};

export function HistoryView({ onCreateRequest, period }: HistoryProps) {
  const { habits, isLoading } = useHabits();
  const ticks = useTicks();
  const today = useLocalDay();
  const history = useMemo(() => {
    const data = new Map<string, Map<string, number>>();
    for (const tick of ticks ?? []) {
      if (tick.date > today || tick.count <= 0) continue;
      const entries = data.get(tick.habitId) ?? new Map<string, number>();
      entries.set(tick.date, tick.count);
      data.set(tick.habitId, entries);
    }
    return data;
  }, [ticks, today]);

  if (isLoading || !ticks) {
    return (
      <div className="space-y-6">
        {Array.from({ length: 3 }, (_, index) => <HabitCardSkeleton key={index} />)}
      </div>
    );
  }

  if (!habits.length) return <NoHabitsPlaceholder onCreateRequest={onCreateRequest} />;

  const start = new Date(`${today}T00:00:00`);
  if (period === "year") start.setMonth(0, 1);
  else start.setDate(start.getDate() - 83);
  const startDay = localDayISO(start);

  return (
    <div className="space-y-6">
      {habits.map(habit => (
        <HabitCard
          key={habit.id}
          habit={habit}
          history={history.get(habit.id) ?? new Map()}
          start={startDay}
          today={today}
        />
      ))}
    </div>
  );
}
