import type { Habit } from "@/db/database.type";
import { habitStreak, isDue, mondayOf } from "@/db/schedule";
import { localDayISO } from "@/db/time";
import { dayOffset } from "./calendar";

export function span(habit: Habit, count: number) {
  return count + " " + (habit.weeklyGoal ? "week" : "day") + (count === 1 ? "" : "s");
}

export function analyze(habit: Habit, history: Map<string, number>, today: string) {
  const streak = habitStreak(habit, history, today);
  const weekly = habit.weeklyGoal;
  const origin = localDayISO(new Date(habit.createdAt));
  // Imports and backfills can predate creation. Do not penalize earlier days.
  let first = origin;
  for (const day of history.keys()) if (day < first) first = day;
  // Exclude the open day/week so an unfinished period cannot look like a miss.
  const stop = weekly ? mondayOf(today) : today;
  const daily = habit.archived ? { ...habit, archived: false } : habit;
  const periods: { recent: boolean; reached: boolean }[] = [];
  const weekdays = Array.from({ length: 7 }, (_, weekday) => ({ weekday, due: 0, met: 0 }));

  for (let week = 8; week > 0; week--) {
    const start = dayOffset(stop, -7 * week);
    let available = 0;
    let met = 0;
    for (let i = 0; i < 7; i++) {
      const day = dayOffset(start, i);
      if (day < first || !isDue(daily, day)) continue;
      const reached = (history.get(day) ?? 0) >= (habit.targetPerDay ?? 1);
      available++;
      if (reached) met++;
      if (!weekly) {
        const row = weekdays[new Date(day).getUTCDay()];
        row.due++;
        if (reached) row.met++;
        periods.push({ recent: week <= 4, reached });
      }
    }
    if (weekly && available >= weekly) periods.push({ recent: week <= 4, reached: met >= weekly });
  }

  const score = (recent: boolean) => {
    const due = periods.filter(period => period.recent === recent);
    const reached = due.filter(period => period.reached).length;
    return { due: due.length, reached, percent: due.length ? Math.round(100 * reached / due.length) : null };
  };
  const current = score(true);
  const previous = score(false);
  const delta = current.percent !== null && previous.percent !== null ? current.percent - previous.percent : null;
  const ranked = weekdays.filter(row => row.due >= 3).sort((a, b) => a.met / a.due - b.met / b.due);
  const lowest = ranked[0];
  const highest = ranked.at(-1);
  const weak = lowest && highest && lowest.met / lowest.due < highest.met / highest.due ? lowest : undefined;
  const afterMiss = periods.filter((_, i) => i > 0 && !periods[i - 1].reached);
  return {
    streak, current, previous, delta, weak,
    recoveries: afterMiss.filter(period => period.reached).length,
    chances: afterMiss.length,
  };
}
