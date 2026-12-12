import type { DailyTick, Habit } from "@/db/database.type";
import { habitStreak, isDue, mondayOf, weeklyProgress } from "@/db/schedule";
import { dayOffset, monthOffset } from "./calendar";

function summarizeHabit(habit: Habit, rows: DailyTick[], today: string) {
  const history = new Map<string, number>();
  for (const row of rows) {
    if (row.date <= today && row.count > 0) history.set(row.date, row.count);
  }
  const streak = habitStreak(habit, history, today);
  const needsToday = (history.get(today) ?? 0) < (habit.targetPerDay ?? 1) && isDue(habit, today);
  const weekly = habit.weeklyGoal;
  let atRisk = needsToday && streak.current > 0;
  if (weekly && atRisk) {
    const missing = weekly - weeklyProgress(habit, history, today);
    let left = 0;
    for (let date = today; date <= dayOffset(mondayOf(today), 6); date = dayOffset(date, 1)) {
      if (isDue(habit, date)) left++;
    }
    atRisk = missing === left;
  }
  return { habit, history, ...streak, atRisk };
}

export type HabitReport = ReturnType<typeof summarizeHabit>;
export type StatsSummary = ReturnType<typeof summarize>;

// The cache belongs to one mounted Stats view. A tick update preserves other row
// references, so only the changed habit needs a fresh streak and schedule scan.
export function createStatsSelector() {
  let cached = new Map<string, { rows: DailyTick[]; report: HabitReport }>();
  let day = "";
  return (habits: Habit[], ticks: DailyTick[], today: string) => {
    const grouped = new Map(habits.map(habit => [habit.id, [] as DailyTick[]]));
    for (const row of ticks) grouped.get(row.habitId)?.push(row);
    const next = new Map<string, { rows: DailyTick[]; report: HabitReport }>();
    const reports = habits.map(habit => {
      const rows = grouped.get(habit.id)!;
      const entry = cached.get(habit.id);
      const hit = entry && day === today && entry.report.habit === habit &&
        entry.rows.length === rows.length && rows.every((row, i) => row === entry.rows[i]);
      const report = hit ? entry.report : summarizeHabit(habit, rows, today);
      next.set(habit.id, { rows, report });
      return report;
    });
    cached = next;
    day = today;
    return combine(reports, today);
  };
}

export function summarize(habits: Habit[], ticks: DailyTick[], today: string) {
  return createStatsSelector()(habits, ticks, today);
}

function combine(reports: HabitReport[], today: string) {
  const totals = new Map<string, number>();
  for (const { history } of reports) {
    for (const [date, count] of history) totals.set(date, count + (totals.get(date) ?? 0));
  }

  const cutoff = dayOffset(today, -29);
  const weekTotals = new Map<string, number>();
  const monthTotals = new Map<string, number>();
  let lastEntryDate = "";
  let totalCompletions = 0;
  let completionsLast30 = 0;
  for (const [date, count] of totals) {
    if (date > lastEntryDate) lastEntryDate = date;
    totalCompletions += count;
    if (date >= cutoff) completionsLast30 += count;
    const week = mondayOf(date);
    const month = date.slice(0, 7);
    weekTotals.set(week, (weekTotals.get(week) ?? 0) + count);
    monthTotals.set(month, (monthTotals.get(month) ?? 0) + count);
  }

  const weeks = Array.from({ length: 4 }, (_, index) => {
    const start = dayOffset(mondayOf(today), -7 * (3 - index));
    const end = index === 3 ? today : dayOffset(start, 6);
    const total = weekTotals.get(start) ?? 0;
    const previous = dayOffset(start, -7);
    // Compare this week so far against the same weekdays last week.
    let baseline = weekTotals.get(previous) ?? 0;
    if (index === 3) {
      baseline = 0;
      for (let day = previous; day <= dayOffset(end, -7); day = dayOffset(day, 1)) {
        baseline += totals.get(day) ?? 0;
      }
    }
    return { start, end, total, delta: total - baseline };
  });

  const active = reports.filter(entry => !entry.habit.archived && entry.longest > 0)
    .sort((a, b) => b.current - a.current || b.longest - a.longest);
  const leagues = [false, true].map(weekly => {
    const entries = active.filter(entry => !!entry.habit.weeklyGoal === weekly);
    const champion = entries.reduce<HabitReport | undefined>(
      (best, entry) => !best || entry.longest > best.longest ? entry : best, undefined);
    return { weekly, champion, leaders: entries.slice(0, 5) };
  });
  const atRisk = active.filter(entry => entry.atRisk)
    .map(entry => ({ habit: entry.habit, streakLength: entry.current }));
  return {
    totalHabits: reports.length, totalCompletions, completionsLast30, activeDays: totals.size,
    lastEntryDate, timeline: { weeks, atRisk }, reports, totals, leagues, monthTotals, today,
    longestStreak: leagues[0].champion,
  };
}

export function monthRecap(summary: StatsSummary, month: string) {
  const previous = monthOffset(month, -1);
  const open = month === summary.today.slice(0, 7);
  const dayLimit = open ? Number(summary.today.slice(8)) : 31;
  const totals = (key: string) => {
    let active = 0;
    let count = 0;
    for (let day = 1; day <= dayLimit; day++) {
      const value = summary.totals.get(key + "-" + String(day).padStart(2, "0")) ?? 0;
      if (value) active++;
      count += value;
    }
    return { active, count };
  };
  const result = totals(month);
  const before = totals(previous);
  const habits = summary.reports.map(({ habit, history }) => {
    let days = 0;
    for (let day = 1; day <= dayLimit; day++) {
      const date = month + "-" + String(day).padStart(2, "0");
      if ((history.get(date) ?? 0) >= (habit.targetPerDay ?? 1)) days++;
    }
    return { habit, days };
  }).filter(row => row.days).sort((a, b) => b.days - a.days);
  return { ...result, habits, before, open };
}
