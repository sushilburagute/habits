import { useMemo } from "react";
import type { DailyTick, Habit } from "@/db/database.type";
import { localDayISO, streaksForDays } from "@/db/time";
import { useLocalDay, useTicks } from "./useDB";

type LeaderboardEntry = {
  habit: Habit;
  current: number;
  longest: number;
  lastMarkedOn?: string;
};

type TimelinePoint = {
  period: string;
  start: string;
  end: string;
  total: number;
  delta: number | null;
};

type AtRiskEntry = {
  habit: Habit;
  streakLength: number;
  lastMarkedOn: string;
};

type InsightTimeline = {
  weeks: Array<TimelinePoint>;
  months: Array<TimelinePoint>;
  atRisk: Array<AtRiskEntry>;
};

export type StatsSummary = {
  totalHabits: number;
  totalCompletions: number;
  completionsLast30: number;
  activeDays: number;
  longestStreak?: LeaderboardEntry;
  leaderboard: Array<LeaderboardEntry>;
  lastEntryDate?: string;
  timeline: InsightTimeline;
};

const EMPTY_SUMMARY: StatsSummary = {
  totalHabits: 0,
  totalCompletions: 0,
  completionsLast30: 0,
  activeDays: 0,
  leaderboard: [],
  timeline: { weeks: [], months: [], atRisk: [] },
};

export function useStatsSummary(habits: Habit[]) {
  const ticks = useTicks();
  const day = useLocalDay();
  const summary = useMemo(
    () => ticks ? summarize(habits, ticks, day) : EMPTY_SUMMARY,
    [habits, ticks, day]
  );
  return { summary, isLoading: !ticks };
}

export function summarize(habits: Habit[], ticks: DailyTick[], today: string): StatsSummary {
  const todayDate = dateFromISO(today);
  const start = new Date(todayDate);
  start.setDate(start.getDate() - 29);
  const cutoff = localDayISO(start);
  const weekTotals = new Map<string, number>();
  const monthTotals = new Map<string, number>();
  const dates = new Map(habits.map(habit => [habit.id, new Array<string>()]));
  const active = new Set<string>();
  let lastEntryDate: string | undefined;
  let totalCompletions = 0;
  let completionsLast30 = 0;

  for (const { habitId, date, count } of ticks) {
    const history = dates.get(habitId);
    if (!history || date > today || count <= 0) continue;
    history.push(date);
    active.add(date);
    totalCompletions += count;
    if (date >= cutoff) completionsLast30 += count;
    if (!lastEntryDate || lastEntryDate < date) lastEntryDate = date;
    const week = localDayISO(startOfWeekDate(dateFromISO(date)));
    const month = date.slice(0, 7);
    weekTotals.set(week, (weekTotals.get(week) ?? 0) + count);
    monthTotals.set(month, (monthTotals.get(month) ?? 0) + count);
  }

  const streaks = habits
    .map(habit => ({ habit, ...streaksForDays(dates.get(habit.id) ?? [], today) }))
    .filter(entry => entry.longest > 0)
    .sort((a, b) => b.current - a.current || b.longest - a.longest);
  const longestStreak = streaks.reduce<LeaderboardEntry | undefined>(
    (best, entry) => !best || entry.longest > best.longest ? entry : best, undefined
  );
  const atRisk = streaks.flatMap(({ habit, current, lastMarkedOn }) =>
    current && lastMarkedOn && lastMarkedOn !== today
      ? [{ habit, streakLength: current, lastMarkedOn }]
      : []
  ).slice(0, 3);

  const currentWeekStart = startOfWeekDate(todayDate);
  const weeks: Array<TimelinePoint> = [];
  for (let offset = 7; offset >= 0; offset -= 1) {
    const start = new Date(currentWeekStart);
    start.setDate(start.getDate() - offset * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    const startISO = localDayISO(start);
    const total = weekTotals.get(startISO) ?? 0;
    weeks.push({
      period: startISO,
      start: startISO,
      end: localDayISO(end),
      total,
      delta: null,
    });
  }
  for (let i = 1; i < weeks.length; i += 1) {
    weeks[i] = {
      ...weeks[i],
      delta: weeks[i].total - weeks[i - 1].total,
    };
  }

  const currentMonthStart = startOfMonth(todayDate);
  const months: Array<TimelinePoint> = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const start = new Date(currentMonthStart);
    start.setMonth(start.getMonth() - offset);
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
    const monthKey = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`;
    months.push({
      period: monthKey,
      start: localDayISO(start),
      end: localDayISO(end),
      total: monthTotals.get(monthKey) ?? 0,
      delta: null,
    });
  }
  for (let i = 1; i < months.length; i += 1) {
    months[i] = {
      ...months[i],
      delta: months[i].total - months[i - 1].total,
    };
  }

  return {
    totalHabits: habits.length,
    totalCompletions,
    completionsLast30,
    activeDays: active.size,
    longestStreak,
    leaderboard: streaks.slice(0, 5),
    lastEntryDate,
    timeline: { weeks, months, atRisk },
  };
}

function startOfWeekDate(date: Date) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const day = start.getDay();
  start.setDate(start.getDate() - ((day + 6) % 7));
  return start;
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function dateFromISO(iso: string) {
  return new Date(`${iso}T00:00:00`);
}
