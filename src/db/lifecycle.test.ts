import "fake-indexeddb/auto";
import { deleteDB, openDB, unwrap } from "idb";
import { forceCloseDatabase } from "fake-indexeddb";
import { beforeEach, expect, it, vi } from "vitest";
import { getDB, openWorkspace } from "./index";
import { onDBEvent } from "./sync";
import {
  createHabit, updateHabit, adjustToday, swapHabits, deleteHabit, getAllHabits,
  getAllTicks, getRangeMap, resetWorkspace, setTick,
} from "./repo";
import { isDue, habitStreak, mondayOf, weeklyProgress } from "./schedule";
import { localDayISO } from "./time";
import { validateHabit } from "./validation";
import type { Habit } from "./database.type";
import { planToday } from "@/features/today/plan";

const base: Habit = {
  id: "a", name: "Read", color: "blue", targetPerDay: 2,
  sortOrder: 1, createdAt: 1, updatedAt: 1,
};
const today = localDayISO(new Date());
beforeEach(resetWorkspace);

it("fails promptly when another tab blocks migration and allows a retry", async () => {
  const name = "blocked-migration";
  const previous = await openDB(name, 1, {
    upgrade(db) {
      db.createObjectStore("ticks", { keyPath: ["habitId", "date"] });
      db.createObjectStore("meta", { keyPath: "key" });
    },
  });
  await expect(openWorkspace(name)).rejects.toThrow("Close other Habits tabs");
  previous.close();
  const close = vi.fn();
  const upgraded = await openWorkspace(name, close);
  expect((await upgraded.get("meta", "app-habits"))?.dbVersion).toBe(2);
  await deleteDB(name);
  expect(close).toHaveBeenCalledTimes(1);
});

it("reopens after a terminated connection and retries a rejected open", async () => {
  const connection = await getDB();
  // fake-indexeddb's declaration takes the constructor, its runtime takes the instance.
  forceCloseDatabase(unwrap(connection) as unknown as Parameters<typeof forceCloseDatabase>[0]);
  const spy = vi.spyOn(indexedDB, "open").mockImplementationOnce(() => {
    throw new DOMException("Blocked", "SecurityError");
  });
  try {
    await expect(getDB()).rejects.toThrow("Blocked");
    expect(await getDB()).not.toBe(connection);
  } finally {
    spy.mockRestore();
  }
});

it("listens for matching cross-tab events and unsubscribes", async () => {
  const channel = new BroadcastChannel("habits-db");
  const changes = vi.fn();
  const off = onDBEvent("tick:changed", changes);
  try {
    channel.postMessage({ name: "habit:updated", detail: "update" });
    channel.postMessage({ name: "tick:changed", detail: "change" });
    await vi.waitFor(() => expect(changes).toHaveBeenCalledWith("change"));
    off();
    await createHabit({ name: "Run", color: "blue" }, true);
    expect(changes).toHaveBeenCalledTimes(1);
  } finally {
    off();
    channel.close();
  }
});

it("migrates a populated v1 database without rewriting dates or timezone", async () => {
  const name = "upgrade-test";
  const db = await openDB(name, 1, {
    upgrade(old) {
      const habits = old.createObjectStore("habits", { keyPath: "id" });
      habits.createIndex("byName", "name");
      habits.createIndex("bySort", "sortOrder");
      const ticks = old.createObjectStore("ticks", { keyPath: ["habitId", "date"] });
      ticks.createIndex("byHabitDate", ["habitId", "date"], { unique: true });
      ticks.createIndex("byDateHabit", ["date", "habitId"], { unique: true });
      old.createObjectStore("meta", { keyPath: "key" });
    },
  });
  const tick = { habitId: base.id, date: "2024-02-29", count: 2 };
  await db.put("habits", base);
  await db.put("ticks", tick);
  await db.put("meta", { key: "app-habits", dbVersion: 1, timezone: "Asia/Kolkata" });
  db.close();
  const upgraded = await openWorkspace(name);
  expect(await upgraded.getAll("years")).toEqual([{habitId: base.id, year: "2024", counts: {"02-29": 2}}]);
  expect(upgraded.version).toBe(2);
  expect(await upgraded.getAll("habits")).toEqual([base]);
  expect(await upgraded.getAll("ticks")).toEqual([tick]);
  expect(await upgraded.get("meta", "app-habits")).toMatchObject({ dbVersion: 2, timezone: "Asia/Kolkata" });
  upgraded.close();
  await deleteDB(name);
});

it("creates a first check-in, serializes edits, swaps, archives and deletes only one history", async () => {
  const a = await createHabit({ name: " Read ", color: "blue" }, true);
  const b = await createHabit({ name: "Run", color: "amber" }, true);
  expect(a.name).toBe("Read");
  await updateHabit(a.id, { sortOrder: 1 });
  await updateHabit(b.id, { sortOrder: 2 });
  await Promise.all([updateHabit(a.id, { color: "rose" }), updateHabit(a.id, { name: "Write" })]);
  await swapHabits(a.id, b.id);
  expect((await getAllHabits()).map(h => h.id)).toEqual([b.id, a.id]);
  expect((await getAllHabits())[1]).toMatchObject({ name: "Write", color: "rose" });
  await updateHabit(a.id, { archived: true });
  await expect(adjustToday(a.id, 1)).rejects.toThrow("not scheduled");
  expect(await getAllTicks()).toHaveLength(2);
  await updateHabit(a.id, { archived: false });
  await setTick(a.id, "2024-02-29", 5);
  await setTick(a.id, "2024-02-28", 3);
  await setTick(a.id, "2024-02-28", 0);
  expect(await getRangeMap(a.id, "2024-02-27", "2024-03-01")).toEqual({ "2024-02-29": 5 });
  await deleteHabit(a.id);
  expect(await (await getDB()).getAll("years")).toHaveLength(1);
  expect(await getAllTicks()).toEqual([{ habitId: b.id, date: today, count: 1 }]);
  await expect(updateHabit(a.id, { archived: false })).rejects.toThrow("no longer exists");
  await expect(swapHabits(a.id, b.id)).rejects.toThrow("no longer exists");
  await expect(setTick(a.id, today, 1)).rejects.toThrow("no longer exists");
});

it("rolls back a paired create when the tick request aborts", async () => {
  const add = IDBObjectStore.prototype.add;
  const spy = vi.spyOn(IDBObjectStore.prototype, "add").mockImplementation(function (this: IDBObjectStore, value: unknown) {
    const request = add.call(this, value);
    if (this.name === "ticks") request.onsuccess = () => this.transaction.abort();
    return request;
  });
  try {
    await expect(createHabit({ name: "Move", color: "blue" }, true)).rejects.toThrow();
  } finally {
    spy.mockRestore();
  }
  expect(await getAllTicks()).toEqual([]);
  expect(await getAllHabits()).toEqual([]);
});

it("rejects invalid writes before changing existing records", async () => {
  const a = await createHabit({ name: "Read", color: "amber" });
  await expect(createHabit({ name: "Walk", color: "blue", archived: true }, true)).rejects.toThrow();
  await expect(updateHabit(a.id, { name: "  " })).rejects.toThrow();
  for (const day of ["2025-02-29", "9999-12-31", "bad"]) await expect(setTick(a.id, day, 1)).rejects.toThrow();
  for (const value of [-1, 1.5, NaN]) await expect(setTick(a.id, today, value)).rejects.toThrow();
  expect(await getAllHabits()).toEqual([a]);
  expect(await getAllTicks()).toEqual([]);
});

it.each([
  { name: "" }, { id: " " }, { color: "constructor" }, { sortOrder: NaN }, { targetPerDay: 0 },
  { archived: "yes" }, { reminder: "25:01" }, { routine: " " }, { weekdays: [0, 0] }, { weekdays: [] },
  { weekdays: [7] }, { weeklyGoal: 8 }, { weeklyGoal: 1, weekdays: [1] }, { pauses: [null] },
  { pauses: [{ start: "2025-03-01", end: "2025-02-28" }] },
])("invalid habit settings %# do not pass validation", patch => {
  expect(() => validateHabit({ ...base, ...patch } as Habit)).toThrow();
});

it("skips weekends, incomplete targets and scheduled vacation days across DST", () => {
  const habit = { ...base, weekdays: [1, 2, 3, 4, 5], pauses: [{ start: "2025-03-10", end: "2025-03-11" }] };
  const history = new Map([["2025-03-07", 2], ["2025-03-08", 2], ["2025-03-12", 3], ["2025-03-13", 1]]);
  expect(isDue(habit, "2025-03-09")).toBe(false);
  expect(isDue(habit, "2025-03-10")).toBe(false);
  expect(habitStreak(habit, history, "2025-03-13")).toEqual({ current: 2, longest: 2, lastMarkedOn: "2025-03-12" });
  expect(habitStreak(habit, history, "2025-03-14").current).toBe(0);
  expect(habitStreak(base, history, "2025-03-13").current).toBe(1);
});

it("counts Monday-based weeks and forgives vacation weeks with too few eligible days", () => {
  const habit = { ...base, weeklyGoal: 2 };
  const history = new Map([
    ["2024-12-26", 2], ["2024-12-27", 3], ["2025-01-02", 1], ["2025-01-06", 2], ["2025-01-12", 2],
  ]);
  expect(mondayOf("2025-01-05")).toBe("2024-12-30");
  expect(weeklyProgress(habit, history, "2025-01-11")).toBe(1);
  expect(habitStreak(habit, history, "2025-01-05").current).toBe(1);
  expect(habitStreak(habit, history, "2025-01-06").current).toBe(0);
  expect(habitStreak(habit, history, "2025-01-12").current).toBe(1);
  const paused = { ...habit, pauses: [{ start: "2024-12-30", end: "2025-01-04" }] };
  expect(habitStreak(paused, history, "2025-01-12")).toEqual({ current: 2, longest: 2, lastMarkedOn: "2025-01-12" });
});

it("separates rest, archive and completed weekly goals while keeping today's undo available", () => {
  const habits = [
    { ...base, routine: "Morning" }, { ...base, id: "b", weekdays: [1] },
    { ...base, id: "c", weeklyGoal: 1 }, { ...base, id: "d", archived: true },
    { ...base, id: "e", weeklyGoal: 1 },
  ];
  const rows = [
    { habitId: "c", date: "2026-01-05", count: 2 }, { habitId: "e", date: "2026-01-06", count: 2 },
  ];
  const plan = planToday(habits, rows, "2026-01-06", false);
  expect(plan).toMatchObject({ total: 2, completed: 1, resting: [habits[1]], metWeekly: [habits[2]], archived: [habits[3]] });
  expect(plan.groups.get("")?.[0].habit.id).toBe("e");
  expect([...planToday(habits, rows, "2026-01-06", true).groups.keys()]).toEqual(["Morning"]);
});
