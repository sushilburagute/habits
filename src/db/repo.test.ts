import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { summarize } from "../hooks/useStats";
import { adjustToday, createHabit, getAllTicks, getAllToday, resetWorkspace } from "./repo";
import { localDayISO, streaksForDays } from "./time";

afterEach(async () => {
  vi.useRealTimers();
  await resetWorkspace();
});

describe("local check-ins", () => {
  it("keeps both ends of a local day on the same date", () => {
    expect(localDayISO(new Date(2026, 0, 1, 0, 1))).toBe("2026-01-01");
    expect(localDayISO(new Date(2026, 0, 1, 23, 59))).toBe("2026-01-01");
  });

  it("serializes concurrent marks and never wraps back to zero at the target", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 0, 1, 0, 1));
    const { id } = await createHabit({ name: "Read", color: "blue", targetPerDay: 2 });
    await Promise.all([adjustToday(id, 1), adjustToday(id, 1), adjustToday(id, 1)]);
    expect(await getAllToday()).toEqual([{ habitId: id, count: 2 }]);
    expect(await getAllTicks()).toEqual([{ habitId: id, count: 2, date: "2026-01-01" }]);
    await Promise.all([adjustToday(id, -1), adjustToday(id, -1), adjustToday(id, -1)]);
    expect(await getAllTicks()).toEqual([]);
  });

  it("prevents orphan marks after a reset", async () => {
    await expect(adjustToday("removed", 1)).rejects.toThrow("no longer exists");
    expect(await getAllTicks()).toEqual([]);
  });
});

describe("streaks and stats", () => {
  it("keeps a streak through yesterday, then lapses after a missed day", () => {
    const days = ["2024-02-28", "2024-02-29", "2024-03-01", "2024-03-10", "2024-03-11"];
    expect(streaksForDays(days, "2024-03-12")).toEqual({
      current: 2, longest: 3, lastMarkedOn: "2024-03-11",
    });
    expect(streaksForDays(days, "2024-03-13")).toEqual({
      current: 0, longest: 3, lastMarkedOn: "2024-03-11",
    });
  });

  it("uses Monday weeks, ignores future marks and includes exactly 30 local days", async () => {
    const habit = await createHabit({ name: "Read", color: "blue", targetPerDay: 2 });
    const ticks = ["2026-10-31", "2026-11-01", "2026-11-28", "2026-11-29", "2026-12-01"]
      .map(date => ({ habitId: habit.id, date, count: 1 }));
    const stats = summarize([habit], ticks, "2026-11-30");
    expect(stats.completionsLast30).toBe(3);
    expect(stats.totalCompletions).toBe(4);
    expect(stats.timeline.weeks.at(-1)).toMatchObject({ start: "2026-11-30", total: 0 });
    expect(stats.timeline.weeks.at(-2)?.total).toBe(2);
    expect(stats.timeline.atRisk[0]).toMatchObject({ habit, streakLength: 2 });
    expect(summarize([habit], [], "2026-11-30").longestStreak).toBeUndefined();
  });
});
