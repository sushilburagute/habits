import { getDB } from "./index";
import { emitDBEvent } from "./sync";
import { localDayISO } from "./time";
import type { Habit, HabitId, ISODateDay, DailyTick } from "./database.type";

// Habits
export async function createHabit(
  input: Pick<Habit, "name" | "color" | "targetPerDay">
): Promise<Habit> {
  const now = Date.now();
  const habit: Habit = {
    id: crypto.randomUUID(),
    name: input.name.trim(),
    color: input.color,
    targetPerDay: input.targetPerDay,
    sortOrder: now,
    createdAt: now,
    updatedAt: now,
  };
  const db = await getDB();
  await db.put("habits", habit);
  emitDBEvent("habit:created", habit.id);
  return habit;
}

export async function updateHabit(id: HabitId, patch: Partial<Omit<Habit, "id" | "createdAt">>) {
  const db = await getDB();
  const existing = await db.get("habits", id);
  if (!existing) return;
  const next: Habit = { ...existing, ...patch, updatedAt: Date.now() };
  await db.put("habits", next);
  emitDBEvent("habit:updated", id);
}

export async function getAllHabits(): Promise<Array<Habit>> {
  const db = await getDB();
  const tx = db.transaction("habits");
  const bySort = tx.store.index("bySort");
  return bySort.getAll(); // already sorted by sortOrder
}

// Ticks
export async function setTick(habitId: HabitId, day: ISODateDay, value: number) {
  const db = await getDB();
  if (value > 0) {
    const rec: DailyTick = { habitId, date: day, count: value };
    await db.put("ticks", rec);
  } else {
    await db.delete("ticks", [habitId, day]);
  }
  emitDBEvent("tick:changed", `${habitId}:${day}`);
}

// A single transaction serializes check-ins from multiple tabs. An extra
// increment at the target must never clear a previously completed day.
export async function adjustToday(habitId: HabitId, delta: 1 | -1) {
  const day = localDayISO(new Date());
  const db = await getDB();
  const tx = db.transaction(["habits", "ticks"], "readwrite");
  const ticks = tx.objectStore("ticks");
  const [existing, habit] = await Promise.all([
    ticks.get([habitId, day]),
    tx.objectStore("habits").get(habitId),
  ]);
  if (!habit) throw new Error("This habit no longer exists.");
  const count = existing?.count ?? 0;
  if ((delta === 1 && count >= (habit.targetPerDay ?? 1)) || (delta === -1 && !count)) {
    return count;
  }
  const next = count + delta;
  const write = next
    ? ticks.put({ habitId, date: day, count: next })
    : ticks.delete([habitId, day]);
  await Promise.all([write, tx.done]);
  emitDBEvent("tick:changed", `${habitId}:${day}`);
  return next;
}

export async function getAllToday(today = localDayISO(new Date())) {
  const db = await getDB();
  const range = IDBKeyRange.bound([today, ""], [today, "\uffff"]);
  const rows = await db.transaction("ticks").store.index("byDateHabit").getAll(range);
  return rows.map((r) => ({ habitId: r.habitId, count: r.count }));
}

export async function getRangeMap(
  habitId: HabitId,
  start: ISODateDay,
  end: ISODateDay
): Promise<Record<ISODateDay, number>> {
  const db = await getDB();
  const range = IDBKeyRange.bound([habitId, start], [habitId, end]);
  const rows = await db.transaction("ticks").store.index("byHabitDate").getAll(range);
  const map: Record<ISODateDay, number> = {};
  for (const row of rows) {
    map[row.date] = row.count;
  }
  return map;
}

export async function getAllTicks(): Promise<Array<DailyTick>> {
  const db = await getDB();
  return db.getAll("ticks");
}

export async function resetWorkspace() {
  const db = await getDB();
  const tx = db.transaction(["habits", "ticks", "meta"], "readwrite");
  await Promise.all([
    tx.objectStore("habits").clear(),
    tx.objectStore("ticks").clear(),
    tx.objectStore("meta").clear(),
  ]);
  await tx.objectStore("meta").put({
    key: "app-habits",
    dbVersion: 1,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  await tx.done;
  emitDBEvent("habit:created", "workspace:reset");
  emitDBEvent("habit:updated", "workspace:reset");
  emitDBEvent("tick:changed", "workspace:reset");
}
