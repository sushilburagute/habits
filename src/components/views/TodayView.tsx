import { useMemo, useState } from "react";

import { useHabits, useTodaySummary } from "@/hooks/useDB";
import { adjustToday } from "@/db/repo";
import type { HabitId } from "@/db/database.type";
import { NoHabitsPlaceholder } from "@/components/NoHabitsPlaceholder";
import { TodaySwipeList } from "@/components/TodaySwipeList";
import { TodayHabitSkeleton } from "@/components/TodayHabitSkeleton";

type TodayViewProps = {
  onCreateRequest: () => void;
};

export function TodayView({ onCreateRequest }: TodayViewProps) {
  const { habits, isLoading: habitsLoading } = useHabits();
  const { rows: todaySummary, isLoading: summaryLoading } = useTodaySummary();
  const isLoading = habitsLoading || summaryLoading;
  const [pending, setPending] = useState<Record<HabitId, boolean>>({});

  const todayMap = useMemo(() => {
    const map = new Map<string, number>();
    todaySummary.forEach((row) => map.set(row.habitId, row.count));
    return map;
  }, [todaySummary]);

  const items = useMemo(
    () =>
      habits.map((habit) => ({
        habit,
        count: todayMap.get(habit.id) ?? 0,
        target:
          typeof habit.targetPerDay === "number" && habit.targetPerDay > 0 ? habit.targetPerDay : 1,
      })),
    [habits, todayMap]
  );

  const [error, setError] = useState("");
  async function adjust(habitId: HabitId, delta: 1 | -1) {
    if (pending[habitId]) return;
    setPending(prev => ({ ...prev, [habitId]: true }));
    setError("");
    try {
      await adjustToday(habitId, delta);
    } catch {
      setError("Could not save your check-in. Check browser storage and try again.");
    } finally {
      setPending(prev => ({ ...prev, [habitId]: false }));
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        {Array.from({ length: 4 }).map((_, index) => (
          <TodayHabitSkeleton key={index} />
        ))}
      </div>
    );
  }

  if (habits.length === 0) {
    return <NoHabitsPlaceholder onCreateRequest={onCreateRequest} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-semibold">Today</h2>
        <p role="status" className="text-sm text-muted-foreground">
          {items.filter(item => item.count >= item.target).length} of {items.length} targets met
        </p>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <TodaySwipeList
        items={items}
        onMarkComplete={id => void adjust(id, 1)}
        onMarkIncomplete={id => void adjust(id, -1)}
        pending={pending}
      />
      <p className="text-sm text-muted-foreground">
        Tap a habit or swipe right to check in. Swipe left to undo.
      </p>
    </div>
  );
}
