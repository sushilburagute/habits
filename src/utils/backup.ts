import { HABIT_COLOR_CONFIG } from "@/constants/colors";
import { getDB } from "@/db";
import type { AppMeta, DailyTick, Habit, HabitColor } from "@/db/database.type";
import { emitDBEvent } from "@/db/sync";
import { localDayISO } from "@/db/time";

export type HabitBackupPayload = {
  habits: Habit[];
  ticks: DailyTick[];
  meta?: AppMeta | null;
};

const BACKUP_VERSION = 1;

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

export async function downloadBackup(filename = `habit-heatmap-${localDayISO(new Date())}.json`) {
  const payload = await createBackupPayload();
  const withMetadata = {
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    ...payload,
  };
  const blob = new Blob([JSON.stringify(withMetadata)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  try {
    anchor.click();
  } finally {
    // Give the browser time to start the download before releasing the blob.
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}

export class InvalidBackupError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isColor(value: unknown): value is HabitColor {
  return isText(value) && Object.hasOwn(HABIT_COLOR_CONFIG, value);
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateBackup(input: unknown): HabitBackupPayload {
  if (!isRecord(input) || !Array.isArray(input.habits) || !Array.isArray(input.ticks)) {
    throw new InvalidBackupError("Choose a Habits backup containing habits and daily records.");
  }
  if (input.version !== undefined && input.version !== BACKUP_VERSION) {
    throw new InvalidBackupError("This backup version is unsupported. Choose a version 1 backup.");
  }

  // Older backups omitted timestamps and sort order.
  const now = Date.now();
  const ids = new Set<string>();
  const habits = input.habits.map((row: unknown, index): Habit => {
    if (!isRecord(row) || !isText(row.id) || ids.has(row.id) || !isText(row.name)
      || !isColor(row.color) || (row.targetPerDay !== undefined && !isCount(row.targetPerDay))) {
      throw new InvalidBackupError(`Habit ${index + 1} is invalid or has a duplicate ID.`);
    }
    const { id, name, color, targetPerDay, createdAt = now, updatedAt = now, sortOrder = createdAt } = row;
    if (typeof createdAt !== "number" || !Number.isSafeInteger(createdAt)
      || typeof updatedAt !== "number" || !Number.isSafeInteger(updatedAt)
      || typeof sortOrder !== "number" || !Number.isFinite(sortOrder)) {
      throw new InvalidBackupError(`Habit ${index + 1} has invalid timestamps or sort order.`);
    }
    ids.add(id);
    return { id, name, color, targetPerDay, createdAt, updatedAt, sortOrder };
  });

  const keys = new Set<string>();
  const ticks = input.ticks.map((row: unknown, index): DailyTick => {
    if (!isRecord(row) || !isText(row.habitId) || !ids.has(row.habitId)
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
  if (!isRecord(meta) || meta.key !== "app-habits" || meta.dbVersion !== 1 || !isText(meta.timezone)) {
    throw new InvalidBackupError("The backup contains invalid workspace settings.");
  }
  return { habits, ticks, meta: { key: meta.key, dbVersion: meta.dbVersion, timezone: meta.timezone } };
}

export async function readBackupFile(file: File) {
  const text = await file.text();
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    throw new InvalidBackupError("This file is not valid JSON. Choose a Habits backup.");
  }
  const payload = validateBackup(input);
  return {
    habitCount: payload.habits.length,
    recordCount: payload.ticks.length,
    restore: () => restoreBackupPayload(payload),
  };
}

async function restoreBackupPayload(payload: HabitBackupPayload) {
  const db = await getDB();
  const tx = db.transaction(["habits", "ticks", "meta"], "readwrite");
  const habits = tx.objectStore("habits");
  const ticks = tx.objectStore("ticks");
  const writes: Promise<unknown>[] = [tx.done];
  try {
    writes.push(habits.clear());
    writes.push(ticks.clear());
    for (const habit of payload.habits) writes.push(habits.add(habit));
    for (const tick of payload.ticks) writes.push(ticks.add(tick));
    if (payload.meta) writes.push(tx.objectStore("meta").put(payload.meta));
  } catch (error) {
    // A synchronous exception while queuing requests won't roll back preceding clears.
    tx.abort();
    await Promise.allSettled(writes);
    throw error;
  }
  await Promise.all(writes);
  emitDBEvent("habit:created", "bulk-import");
  emitDBEvent("tick:changed", "bulk-import");
}
