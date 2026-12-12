import { updateYear, expandYears } from "./yearIndex";
import { getDB, workspaceMeta } from "./index";
import { emitDBEvent } from "./sync";
import { isDue } from "./schedule";
import { HabitValidationError, isCount, isDay, validateHabit } from "./validation";
import { localDayISO } from "./time";
import type { Habit, HabitId, ISODateDay, DailyTick } from "./database.type";

// Habits
export type HabitInput = Omit<Habit, "id" | "createdAt" | "updatedAt" | "sortOrder">;

export async function createHabit(input: HabitInput, checkIn = false): Promise<Habit> {
  const now = Date.now();
  const habit: Habit = {
    ...input,
    id: crypto.randomUUID(),
    name: input.name.trim(),
    sortOrder: now,
    createdAt: now,
    updatedAt: now,
  };
  validateHabit(habit);
  const day = localDayISO(new Date(now));
  if (checkIn && !isDue(habit, day)) throw new HabitValidationError("This habit is not scheduled today.");
  const db = await getDB();
  const tx = db.transaction(["habits", "ticks", "years"], "readwrite");
  await Promise.all([
    tx.objectStore("habits").add(habit),
    checkIn && updateYear(tx.objectStore("years"), habit.id, day, 1),
    checkIn && tx.objectStore("ticks").add({ habitId: habit.id, date: day, count: 1 }),
    tx.done,
  ]);
  emitDBEvent("habit:created", habit.id);
  if (checkIn) emitDBEvent("tick:changed", `${habit.id}:${day}`);
  return habit;
}

export async function updateHabit(id: HabitId, patch: Partial<Omit<Habit, "id" | "createdAt">>) {
  const db = await getDB();
  const tx = db.transaction("habits", "readwrite");
  const existing = await tx.store.get(id);
  if (!existing) throw new Error("This habit no longer exists.");
  const next: Habit = { ...existing, ...patch, id, createdAt: existing.createdAt, updatedAt: Date.now() };
  next.name = next.name.trim();
  validateHabit(next);
  await Promise.all([tx.store.put(next), tx.done]);
  emitDBEvent("habit:updated", id);
}

export async function swapHabits(id: HabitId, otherId: HabitId) {
  const db = await getDB();
  const tx = db.transaction("habits", "readwrite");
  const rows = await tx.store.index("bySort").getAll();
  const first = rows.findIndex(row => row.id === id);
  const second = rows.findIndex(row => row.id === otherId);
  if (first < 0 || second < 0) throw new Error("This habit no longer exists.");
  [rows[first], rows[second]] = [rows[second], rows[first]];
  // Imported habits may share the same sortOrder. Normalize on first reorder.
  const now = Date.now();
  const writes = rows.flatMap((row, index) => row.sortOrder === index
    ? [] : [tx.store.put({ ...row, sortOrder: index, updatedAt: now })]);
  await Promise.all([...writes, tx.done]);
  emitDBEvent("habit:updated", id);
}

export async function deleteHabit(id: HabitId) {
  const db = await getDB();
  const tx = db.transaction(["habits", "ticks", "years"], "readwrite");
  const history = IDBKeyRange.bound([id], [id, []]);
  await Promise.all([tx.objectStore("ticks").delete(history), tx.objectStore("years").delete(history), tx.objectStore("habits").delete(id), tx.done]);
  emitDBEvent("habit:updated", id);
  emitDBEvent("tick:changed", "deleted");
}

export async function getAllHabits(): Promise<Array<Habit>> {
  const db = await getDB();
  const tx = db.transaction("habits");
  const bySort = tx.store.index("bySort");
  return bySort.getAll(); // already sorted by sortOrder
}

// Ticks
export async function setTick(habitId: HabitId, day: ISODateDay, value: number) {
  if (!isDay(day) || day > localDayISO(new Date())) throw new HabitValidationError("Choose today or an earlier date.");
  if (value !== 0 && !isCount(value)) throw new HabitValidationError("Choose a non-negative whole number.");
  const db = await getDB();
  const tx = db.transaction(["habits", "ticks", "years"], "readwrite");
  if (!await tx.objectStore("habits").get(habitId)) throw new Error("This habit no longer exists.");
  const ticks = tx.objectStore("ticks");
  const write = value ? ticks.put({ habitId, date: day, count: value }) : ticks.delete([habitId, day]);
  await Promise.all([write, updateYear(tx.objectStore("years"), habitId, day, value), tx.done]);
  emitDBEvent("tick:changed", `${habitId}:${day}`);
}

// A single transaction serializes check-ins from multiple tabs. An extra
// increment at the target must never clear a previously completed day.
export async function adjustToday(habitId: HabitId, delta: 1 | -1) {
  const day = localDayISO(new Date());
  const db = await getDB();
  const tx = db.transaction(["habits", "ticks", "years"], "readwrite");
  const ticks = tx.objectStore("ticks");
  const [existing, habit] = await Promise.all([
    ticks.get([habitId, day]),
    tx.objectStore("habits").get(habitId),
  ]);
  if (!habit) throw new Error("This habit no longer exists.");
  if (!isDue(habit, day)) throw new HabitValidationError("This habit is not scheduled today.");
  const count = existing?.count ?? 0;
  if ((delta === 1 && count >= (habit.targetPerDay ?? 1)) || (delta === -1 && !count)) {
    return count;
  }
  const next = count + delta;
  const write = next
    ? ticks.put({ habitId, date: day, count: next })
    : ticks.delete([habitId, day]);
  await Promise.all([write, updateYear(tx.objectStore("years"), habitId, day, next), tx.done]);
  emitDBEvent("tick:changed", `${habitId}:${day}`);
  return next;
}

export async function getAllToday(today = localDayISO(new Date())) {
  const db = await getDB();
  const range = IDBKeyRange.bound([today], [today, []]);
  const rows = await db.transaction("ticks").store.index("byDateHabit").getAll(range);
  return rows.map((r) => ({ habitId: r.habitId, count: r.count }));
}

export async function getRangeMap(
  habitId: HabitId,
  start: ISODateDay,
  end: ISODateDay
): Promise<Record<ISODateDay, number>> {
  const db = await getDB();
  const range = IDBKeyRange.bound([habitId, start.slice(0, 4)], [habitId, end.slice(0, 4)]);
  const rows = expandYears(await db.getAll("years", range), start, end);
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
  const tx = db.transaction(["habits", "ticks", "years", "meta"], "readwrite");
  await Promise.all([
    tx.objectStore("habits").clear(),
    tx.objectStore("ticks").clear(),
    tx.objectStore("years").clear(),
    tx.objectStore("meta").clear(),
  ]);
  await tx.objectStore("meta").put(workspaceMeta());
  await tx.done;
  emitDBEvent("habit:created", "workspace:reset");
  emitDBEvent("habit:updated", "workspace:reset");
  emitDBEvent("tick:changed", "workspace:reset");
}
