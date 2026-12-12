import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Focus, Sparkles } from "lucide-react";
import { useHabits, useLocalDay, useTicks } from "@/hooks/useDB";
import { adjustToday, deleteHabit, getRangeMap, swapHabits, updateHabit } from "@/db/repo";
import { habitStreak, isPaused, mondayOf, weeklyProgress } from "@/db/schedule";
import { HabitValidationError } from "@/db/validation";
import type { Habit } from "@/db/database.type";
import { NoHabitsPlaceholder } from "@/components/NoHabitsPlaceholder";
import { TodaySwipeList } from "@/components/TodaySwipeList";
import { TodayHabitSkeleton } from "@/components/TodayHabitSkeleton";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { HabitActions } from "@/features/today/HabitActions";
import { planToday } from "@/features/today/plan";

type TodayViewProps = {
  onCreateRequest: () => void;
  onEditRequest: (habit: Habit) => void;
};

export function TodayView({ onCreateRequest, onEditRequest }: TodayViewProps) {
  const { habits, isLoading } = useHabits();
  const today = useLocalDay();
  const rows = useTicks(mondayOf(today), today);
  const [focus, setFocus] = useState(false);
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<Habit>();
  const [milestone, setMilestone] = useState("");
  const revision = useRef(0);
  const busyIds = useRef(new Set<string>());
  const plan = useMemo(() => planToday(habits, rows ?? [], today, focus), [habits, rows, today, focus]);

  useEffect(() => {
    if (!milestone) return;
    const timer = window.setTimeout(() => setMilestone(""), 3600);
    return () => window.clearTimeout(timer);
  }, [milestone]);

  const run = useCallback(async (habit: Habit, action: () => Promise<void>) => {
    const id = habit.id;
    if (busyIds.current.has(id)) return;
    busyIds.current.add(id);
    setPending(prev => ({ ...prev, [id]: true }));
    revision.current++;
    setError("");
    setMilestone("");
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof HabitValidationError ? cause.message : "Could not save changes. Check browser storage and try again.");
    } finally {
      busyIds.current.delete(id);
      setPending(prev => ({ ...prev, [id]: false }));
    }
  }, []);

  const celebrate = useCallback(async (habit: Habit, request: number) => {
    const history = new Map(Object.entries(await getRangeMap(habit.id, "0000-01-01", today)));
    if (request !== revision.current) return;
    if (habit.weeklyGoal && weeklyProgress(habit, history, today) !== habit.weeklyGoal) return;
    const { current, longest } = habitStreak(habit, history, today);
    const unit = habit.weeklyGoal ? "week" : "day";
    if (current === 1 || [3, 7, 14, 30, 50, 100, 365].includes(current)) {
      setMilestone(`${habit.name} · ${current === 1 ? "Target met!" : `${current}-${unit} streak!`}`);
    } else if (current === longest && current > 1) {
      history.delete(today);
      if (habitStreak(habit, history, today).longest < current) {
        setMilestone(`${habit.name} · Personal best of ${current} ${unit}s!`);
      }
    }
  }, [today]);

  const adjust = useCallback((id: string, delta: 1 | -1) => {
    const habit = habits.find(h => h.id === id);
    if (!habit) return;
    void run(habit, async () => {
      const request = revision.current;
      const count = await adjustToday(id, delta);
      if (delta === 1 && count === (habit.targetPerDay ?? 1)) {
        // A failed celebration read must not report a failed check-in.
        void celebrate(habit, request).catch(() => undefined);
      }
    });
  }, [celebrate, habits, run]);

  const mark = useCallback((id: string) => adjust(id, 1), [adjust]);
  const undo = useCallback((id: string) => adjust(id, -1), [adjust]);

  const actions = useCallback((habit: Habit, disabled: boolean, above?: Habit, below?: Habit) => {
    return (
      <HabitActions habit={habit} disabled={disabled}
        edit={() => onEditRequest(habit)}
        archive={() => void run(habit, () => updateHabit(habit.id, { archived: !habit.archived }))}
        remove={() => setRemoving(habit)}
        up={above && (() => void run(habit, () => swapHabits(habit.id, above.id)))}
        down={below && (() => void run(habit, () => swapHabits(habit.id, below.id)))}
      />
    );
  }, [onEditRequest, run]);

  if (isLoading || !rows) {
    return <div className="space-y-6">{[0, 1, 2].map(i => <TodayHabitSkeleton key={i} />)}</div>;
  }
  if (!habits.length) return <NoHabitsPlaceholder onCreateRequest={onCreateRequest} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Today</h2>
          <p role="status" className="text-sm text-muted-foreground">
            {plan.total ? `${plan.completed} of ${plan.total} targets met` : "No habits due today"}
          </p>
        </div>
        <Button variant={focus ? "default" : "outline"} aria-pressed={focus} onClick={() => setFocus(!focus)}>
          <Focus /> {focus ? "Exit focus" : "Focus"}
        </Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {milestone && (
        <div role="status" className="pointer-events-none fixed bottom-5 left-1/2 z-40 flex w-max max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-xl border bg-popover px-4 py-3 text-sm font-medium shadow-lg motion-safe:animate-in motion-safe:slide-in-from-bottom-1 [overflow-wrap:anywhere]">
          <Sparkles className="size-4 shrink-0 text-amber-500" /> {milestone}
        </div>
      )}
      {focus && !plan.groups.size && (
        <p className="text-muted-foreground">Nothing left for today. Exit focus to see all habits.</p>
      )}
      {Array.from(plan.groups, ([routine, items]) => (
        <section key={routine} className="space-y-3">
          {(routine || plan.groups.size > 1) && <h3 className="text-sm font-medium [overflow-wrap:anywhere]">{routine || "Other habits"}</h3>}
          <TodaySwipeList items={items} pending={pending} actions={actions}
            onMarkComplete={mark} onMarkIncomplete={undo} />
        </section>
      ))}
      {!focus && plan.total > 0 && (
        <p className="text-sm text-muted-foreground">Tap a habit or swipe right to check in. Swipe left to undo.</p>
      )}
      {!focus && [
        { title: "Weekly targets met", items: plan.metWeekly },
        { title: "Not scheduled today", items: plan.resting },
        { title: "Archived", items: plan.archived },
      ].map(({ title, items }) => items.length > 0 && (
        <details key={title} className="border-t pt-4">
          <summary className="cursor-pointer text-sm font-medium">{title} ({items.length})</summary>
          <ul className="mt-2 divide-y">
            {items.map(habit => (
              <li key={habit.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span className="[overflow-wrap:anywhere]">{habit.name}
                  {isPaused(habit, today) && <span className="text-muted-foreground"> · Paused</span>}
                </span>
                {actions(habit, pending[habit.id] === true)}
              </li>
            ))}
          </ul>
        </details>
      ))}
      {removing && (
        <Dialog open onOpenChange={open => { if (!open) setRemoving(undefined); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="[overflow-wrap:anywhere]">Delete {removing.name}?</DialogTitle>
              <DialogDescription>This permanently removes the habit and all its check-ins. Archive it instead to keep its history.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setRemoving(undefined)}>Cancel</Button>
              <Button variant="destructive" onClick={() => {
                setRemoving(undefined);
                void run(removing, () => deleteHabit(removing.id));
              }}>Delete habit</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
