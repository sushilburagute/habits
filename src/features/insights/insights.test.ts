import { describe, expect, it } from "vitest";
import type { Habit } from "@/db/database.type";
import { buildDays, dayOffset, historyRange, monthOffset } from "./calendar";
import { createStatsSelector, monthRecap, summarize } from "./stats";
import { analyze, span } from "./trends";

const habit: Habit = {
  id: "reading", name: "Read", color: "rose", sortOrder: 1,
  createdAt: 0, updatedAt: 0, targetPerDay: 2,
};
const row = (date: string, count = 2, habitId = habit.id) => ({ habitId, date, count });

describe("calendar", () => {
  it("groups weeks across leap years and local daylight saving changes", () => {
    expect(dayOffset("2024-03-10", 1)).toBe("2024-03-11");
    expect(dayOffset("2024-11-03", -1)).toBe("2024-11-02");
    expect(monthOffset("2024-01", -1)).toBe("2023-12");
    expect(historyRange("2025-01-01", "year", 0)).toEqual({ start: "2025-01-01", end: "2025-01-01" });
    const leap = historyRange("2025-01-01", "year", 1);
    const days = buildDays(leap.start, leap.end);
    expect(days).toHaveLength(366);
    expect(days[0]).toEqual({ iso: "2024-01-01", weekday: 0, month: "Jan" });
    expect(days[59].iso).toBe("2024-02-29");
    const range = historyRange("2024-03-30", "week", 0);
    expect(buildDays(range.start, range.end)).toHaveLength(84);
    expect(historyRange("2024-03-30", "week", 1).end).toBe(dayOffset(range.start, -1));
  });
});

describe("schedule insights", () => {
  it("counts partial check-ins but categorizes missed targets separately", () => {
    const today = "2024-04-01";
    const history = new Map<string, number>();
    for (let i = 1; i <= 56; i++) {
      history.set(dayOffset(today, -i), i > 28 && i % 7 === 0 ? 1 : 2);
    }
    const metrics = analyze(habit, history, today);
    expect(metrics.current).toMatchObject({ due: 28, reached: 28, percent: 100 });
    expect(metrics.previous.reached).toBe(24);
    expect(metrics.delta).toBe(14);
    expect(metrics.weak).toEqual({ weekday: 1, due: 8, met: 4 });
    expect(metrics.recoveries).toBe(4);
    expect(metrics.chances).toBe(4);
    expect(span(habit, 1)).toBe("1 day");
    expect(span({ ...habit, weeklyGoal: 2 }, 3)).toBe("3 weeks");
  });

  it("excludes days before tracking and uses backfilled dates when present", () => {
    const created = { ...habit, createdAt: new Date(2024, 2, 31, 9).getTime(), archived: true };
    const metrics = analyze(created, new Map([["2024-03-30", 2]]), "2024-04-01");
    expect(metrics.current).toEqual({ reached: 1, due: 2, percent: 50 });
    expect(metrics.delta).toBeNull();
    expect(metrics.weak).toBeUndefined();
  });

  it("counts goals per full week and omits weeks entirely on vacation", () => {
    const weekly = { ...habit, weeklyGoal: 2, pauses: [{ start: "2024-03-11", end: "2024-03-17" }] };
    const history = new Map([["2024-03-04", 2], ["2024-03-05", 2], ["2024-03-25", 1]]);
    const metrics = analyze(weekly, history, "2024-04-02");
    expect(metrics.current).toEqual({ reached: 1, due: 3, percent: 33 });
    expect(metrics.weak).toBeUndefined();
  });
});

describe("incremental stats", () => {
  it("reuses only unchanged reports and drops deleted habits", () => {
    const other = { ...habit, id: "b" };
    const select = createStatsSelector();
    const a = row("2024-01-01");
    const b = row("2024-01-02", 1, "b");
    const initial = select([habit, other], [a, b], "2024-01-03");
    const updated = select([habit, other], [a, { ...b, count: 2 }], "2024-01-03");
    expect(updated.reports[0]).toBe(initial.reports[0]);
    expect(updated.reports[1]).not.toBe(initial.reports[1]);
    expect(updated.totalCompletions).toBe(4);
    expect(select([habit], [a, b], "2024-01-04").totalCompletions).toBe(2);
    expect(select([], [a, b], "2024-01-04").reports).toEqual([]);
  });

  it("compares elapsed weekdays, includes archived counts and excludes archived ranks", () => {
    const archived = { ...habit, archived: true, id: "archived" };
    const data = summarize([habit, archived], [
      row("2024-01-01"), row("2024-01-02", 4), row("2024-01-08", 3, archived.id),
      row("2024-01-09"), row("2024-01-08", 2, "orphan"),
    ], "2024-01-08");
    expect(data.timeline.weeks.at(-1)).toMatchObject({ total: 3, delta: 1 });
    expect(data.leagues[0].leaders.map(row => row.habit.id)).toEqual(["reading"]);
    expect(data.activeDays).toBe(3);
    expect(data.lastEntryDate).toBe("2024-01-08");
  });

  it("flags only weekly streaks on the last possible day to stay on track", () => {
    const weekly = { ...habit, weeklyGoal: 2 };
    const ticks = [row("2024-01-01"), row("2024-01-03"), row("2024-01-08")];
    expect(summarize([weekly], ticks, "2024-01-13").timeline.atRisk).toHaveLength(0);
    expect(summarize([weekly], ticks, "2024-01-14").timeline.atRisk).toHaveLength(1);
    expect(summarize([weekly], [...ticks, row("2024-01-14")], "2024-01-14").timeline.atRisk).toHaveLength(0);
  });

  it("matches open recap months to prior month days and compares full past months", () => {
    const data = summarize([habit], [
      row("2024-02-03"), row("2024-02-29", 4), row("2024-03-01"), row("2024-03-04", 1),
    ], "2024-03-05");
    const open = monthRecap(data, "2024-03");
    expect(open).toMatchObject({ active: 2, count: 3, before: { active: 1, count: 2 }, open: true });
    expect(open.habits[0].days).toBe(1);
    expect(monthRecap(data, "2024-02")).toMatchObject({ active: 2, count: 6, open: false });
  });
});
