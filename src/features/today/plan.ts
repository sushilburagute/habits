import type { DailyTick, Habit } from "@/db/database.type";
import { isDue, weeklyProgress } from "@/db/schedule";

export type TodayItem = { habit: Habit; target: number; count: number; weeklyCount?: number };

export function planToday(habits: Habit[], ticks: DailyTick[], today: string, focus: boolean) {
  const history = new Map<string, Map<string, number>>();
  for (const tick of ticks) {
    const days = history.get(tick.habitId) ?? new Map<string, number>();
    days.set(tick.date, tick.count);
    history.set(tick.habitId, days);
  }

  const groups = new Map<string, TodayItem[]>();
  const archived: Habit[] = [];
  const resting: Habit[] = [];
  const metWeekly: Habit[] = [];
  let total = 0;
  let completed = 0;
  for (const habit of habits) {
    if (habit.archived) { archived.push(habit); continue; }
    if (!isDue(habit, today)) { resting.push(habit); continue; }
    const days = history.get(habit.id) ?? new Map<string, number>();
    const count = days.get(today) ?? 0;
    const target = habit.targetPerDay ?? 1;
    const weeklyCount = habit.weeklyGoal ? weeklyProgress(habit, days, today) : undefined;
    if (habit.weeklyGoal && (weeklyCount ?? 0) >= habit.weeklyGoal && !count) {
      metWeekly.push(habit);
      continue;
    }
    total++;
    if (count >= target) {
      completed++;
      if (focus) continue;
    }
    const routine = habit.routine ?? "";
    const items = groups.get(routine) ?? [];
    items.push({ habit, count, target, weeklyCount });
    groups.set(routine, items);
  }
  return { groups, archived, resting, metWeekly, total, completed };
}
