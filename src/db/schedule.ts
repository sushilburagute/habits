import type { Habit } from "./database.type";
import { streaksForDays } from "./time";

// Use UTC only for arithmetic on already-local calendar keys. This avoids
// skipping or double-counting a day across daylight saving changes.
const DAY = 86_400_000;
const iso = (timestamp: number) => new Date(timestamp).toISOString().slice(0, 10);

export function mondayOf(day: string) {
  const date = new Date(day);
  return iso(date.getTime() - ((date.getUTCDay() + 6) % 7) * DAY);
}

export function isPaused(habit: Habit, day: string) {
  return habit.pauses?.some(range => range.start <= day && day <= range.end) ?? false;
}

function scheduled(habit: Habit, day: string) {
  return !isPaused(habit, day) && (!habit.weekdays || habit.weekdays.includes(new Date(day).getUTCDay()));
}

export function isDue(habit: Habit, day: string) {
  return !habit.archived && scheduled(habit, day);
}

/** A flexible weekly goal is earned once per distinct day that met the daily target. */
export function weeklyProgress(habit: Habit, history: Map<string, number>, today: string) {
  const start = Date.parse(mondayOf(today));
  let total = 0;
  for (let timestamp = start; timestamp <= Date.parse(today); timestamp += DAY) {
    const day = iso(timestamp);
    if (scheduled(habit, day) && (history.get(day) ?? 0) >= (habit.targetPerDay ?? 1)) total++;
  }
  return total;
}

function availableDays(habit: Habit, monday: number) {
  if (!habit.pauses?.length) return 7;
  let days = 0;
  for (let i = 0; i < 7; i++) if (!isPaused(habit, iso(monday + i * DAY))) days++;
  return days;
}

/** Count fulfilled scheduled days, or consecutive successful weeks for weekly goals.
 * Paused periods and today's open period never break a streak. Archive hides a
 * habit from Today without removing its completed history.
 */
export function habitStreak(habit: Habit, history: Map<string, number>, today: string) {
  const target = habit.targetPerDay ?? 1;
  const completed: string[] = [];
  for (const [day, count] of history) {
    if (day <= today && count >= target && scheduled(habit, day)) completed.push(day);
  }
  completed.sort();
  if (!habit.weeklyGoal && !habit.weekdays && !habit.pauses?.length) return streaksForDays(completed, today);

  const lastMarkedOn = completed.at(-1);
  const weekly = habit.weeklyGoal;
  const periodLength = weekly ? 7 * DAY : DAY;
  const openPeriod = Date.parse(weekly ? mondayOf(today) : today);
  const periods = new Map<number, number>();
  for (const day of completed) {
    const start = Date.parse(weekly ? mondayOf(day) : day);
    periods.set(start, (periods.get(start) ?? 0) + 1);
  }

  function missedBetween(previous: number, end: number) {
    for (let t = previous + periodLength; t < end; t += periodLength) {
      // A week with too few non-vacation days to reach the goal is neutral.
      if (weekly ? availableDays(habit, t) >= weekly : scheduled(habit, iso(t))) return true;
    }
    return false;
  }

  let previous = NaN;
  let current = 0;
  let longest = 0;
  for (const [period, count] of periods) {
    if (count < (weekly ?? 1)) continue;
    current = missedBetween(previous, period) ? 1 : current + 1;
    longest = Math.max(longest, current);
    previous = period;
  }
  if (missedBetween(previous, openPeriod)) current = 0;
  return { current, longest, lastMarkedOn };
}
