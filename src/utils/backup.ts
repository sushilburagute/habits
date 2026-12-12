import { groupYears } from "@/db/yearIndex";
import { DB_VERSION, getDB } from "@/db";
import type { AppMeta, DailyTick, Habit } from "@/db/database.type";
import { emitDBEvent } from "@/db/sync";
import { localDayISO } from "@/db/time";
import { isCount, isDay, validateHabit } from "@/db/validation";
import { decryptBackup, encryptBackup, InvalidBackupError } from "./backupCrypto";
import { recordExport } from "./backupStatus";

export { InvalidBackupError, PasswordRequiredError } from "./backupCrypto";

export type HabitBackupPayload = {
  habits: Habit[];
  ticks: DailyTick[];
  meta?: AppMeta | null;
};

const BACKUP_VERSION = 2;

export async function createBackupPayload(): Promise<HabitBackupPayload> {
  const db = await getDB();
  const tx = db.transaction(["habits", "ticks", "meta"]);
  const [habits, ticks, meta] = await Promise.all([
    tx.objectStore("habits").getAll(),
    tx.objectStore("ticks").getAll(),
    tx.objectStore("meta").get("app-habits"),
    tx.done,
  ]);
  return {
    habits,
    ticks,
    meta: meta && { key: meta.key, dbVersion: meta.dbVersion, timezone: meta.timezone },
  };
}

export async function serializeBackup(payload: HabitBackupPayload, password?: string) {
  const clear = JSON.stringify({ version: BACKUP_VERSION, exportedAt: new Date().toISOString(), ...payload });
  return password === undefined ? clear : JSON.stringify(await encryptBackup(clear, password));
}

export async function downloadBackup(
  filename?: string,
  password?: string
) {
  const text = await serializeBackup(await createBackupPayload(), password);
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename ?? `habit-heatmap-${localDayISO(new Date())}${password ? ".encrypted" : ""}.json`;
  try {
    anchor.click();
    recordExport();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateBackup(input: unknown): HabitBackupPayload {
  if (!isRecord(input) || !Array.isArray(input.habits) || !Array.isArray(input.ticks)) {
    throw new InvalidBackupError("Choose a Habits backup containing habits and daily records.");
  }
  if (input.version !== undefined && input.version !== 1 && input.version !== BACKUP_VERSION) {
    throw new InvalidBackupError("Unsupported backup. Choose a version 1 or 2 backup.");
  }

  // Early backups omitted timestamps and sort order. Only copy recognized fields.
  const now = Date.now();
  const ids = new Set<string>();
  const habits = input.habits.map((row: unknown, index): Habit => {
    const invalid = new InvalidBackupError(`Habit ${index + 1} is invalid or has a duplicate ID.`);
    if (!isRecord(row)) throw invalid;
    const {
      id, name, color, targetPerDay, createdAt = now, updatedAt = now, sortOrder = createdAt,
      archived, weekdays, weeklyGoal, routine, pauses, reminder,
    } = row;
    const habit = {
      id, name, color, targetPerDay, createdAt, updatedAt, sortOrder, archived,
      weekdays, weeklyGoal, routine, pauses, reminder,
    } as Habit;
    try {
      validateHabit(habit);
    } catch {
      throw invalid;
    }
    if (ids.has(habit.id)) throw invalid;
    ids.add(habit.id);
    return habit;
  });

  const keys = new Set<string>();
  const ticks = input.ticks.map((row: unknown, index): DailyTick => {
    if (!isRecord(row) || typeof row.habitId !== "string" || !ids.has(row.habitId)
      || !isDay(row.date) || !isCount(row.count)) {
      throw new InvalidBackupError(`Daily record ${index + 1} has an invalid habit, date, or count.`);
    }
    const key = `${row.habitId}:${row.date}`;
    if (keys.has(key)) throw new InvalidBackupError(`Daily record ${index + 1} is a duplicate.`);
    keys.add(key);
    return { habitId: row.habitId, date: row.date, count: row.count };
  });

  const { meta } = input;
  if (meta == null) return { habits, ticks };
  if (!isRecord(meta) || meta.key !== "app-habits" || (meta.dbVersion !== 1 && meta.dbVersion !== DB_VERSION)
    || typeof meta.timezone !== "string" || !meta.timezone.trim()) {
    throw new InvalidBackupError("The backup contains invalid workspace settings.");
  }
  return { habits, ticks, meta: { key: meta.key, dbVersion: DB_VERSION, timezone: meta.timezone } };
}

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new InvalidBackupError("This file is not valid JSON. Choose a Habits backup.");
  }
}

export async function decodeBackup(text: string, password?: string) {
  const input = parseJson(text);
  if (isRecord(input) && "encryption" in input) {
    return validateBackup(parseJson(await decryptBackup(input, password)));
  }
  return validateBackup(input);
}

export async function readBackupFile(file: File, password?: string) {
  const payload = await decodeBackup(await file.text(), password);
  const before = workspaceContent(await createBackupPayload());
  return {
    habitCount: payload.habits.length,
    recordCount: payload.ticks.length,
    restore: () => restoreBackupPayload(payload, before),
  };
}

// Stable across property-order changes after importing. IndexedDB orders both
// collections by primary key. Local timezone is a preference, not a check-in.
export function workspaceContent({ habits, ticks }: HabitBackupPayload) {
  return JSON.stringify({ habits, ticks }, [
    "habits", "ticks", "id", "name", "color", "targetPerDay", "sortOrder", "createdAt", "updatedAt",
    "archived", "weekdays", "weeklyGoal", "routine", "pauses", "start", "end", "reminder",
    "habitId", "date", "count",
  ]);
}

export async function restoreBackupPayload(payload: HabitBackupPayload, before: string) {
  const db = await getDB();
  const tx = db.transaction(["habits", "ticks", "meta", "years"], "readwrite");
  const habits = tx.objectStore("habits");
  const ticks = tx.objectStore("ticks");
  const [currentHabits, currentTicks] = await Promise.all([habits.getAll(), ticks.getAll()]);
  if (workspaceContent({ habits: currentHabits, ticks: currentTicks }) !== before) {
    throw new InvalidBackupError("This workspace changed since preview. Start again to see the latest data.");
  }
  const writes: Promise<unknown>[] = [tx.done];
  try {
    writes.push(habits.clear());
    writes.push(ticks.clear());
    const years = tx.objectStore("years");
    writes.push(years.clear());
    for (const group of groupYears(payload.ticks)) writes.push(years.add(group));
    for (const habit of payload.habits) writes.push(habits.add(habit));
    for (const tick of payload.ticks) writes.push(ticks.add(tick));
    if (payload.meta) writes.push(tx.objectStore("meta").put(payload.meta));
  } catch (error) {
    tx.abort();
    await Promise.allSettled(writes);
    throw error;
  }
  await Promise.all(writes);
  emitDBEvent("habit:created", "bulk-import");
  emitDBEvent("tick:changed", "bulk-import");
}
