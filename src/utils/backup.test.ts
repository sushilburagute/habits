import "fake-indexeddb/auto";
import { beforeEach, expect, it, vi } from "vitest";
import { createHabit, resetWorkspace, setTick } from "@/db/repo";
import { seedExample } from "@/db/seed";
import { onDBEvent } from "@/db/sync";
import { createBackupPayload, InvalidBackupError, readBackupFile } from "./backup";

const habit = { id: "one", name: "Read", color: "blue" };
const tick = { habitId: "one", date: "2024-02-29", count: 2 };
const valid = { habits: [habit], ticks: [tick] };
const file = (value: unknown) => new File([JSON.stringify(value)], "backup.json");

beforeEach(async () => {
  await resetWorkspace();
  const original = await createHabit({ name: "Morning Run", color: "rose" });
  await setTick(original.id, "2025-01-01", 3);
});

it.each([
  {},
  { ...valid, version: 2 },
  { ...valid, habits: [habit, habit] },
  { ...valid, habits: [{ ...habit, color: "constructor" }] },
  { ...valid, habits: [{ ...habit, targetPerDay: -1 }] },
  { ...valid, ticks: [tick, tick] },
  { ...valid, ticks: [{ ...tick, habitId: "missing" }] },
  { ...valid, ticks: [{ ...tick, date: "2025-02-29" }] },
  { ...valid, ticks: [{ ...tick, count: 1.5 }] },
  { ...valid, meta: { key: "wrong" } },
])("rejects invalid backups before any writes (%#)", async (input) => {
  const before = await createBackupPayload();
  await expect(readBackupFile(file(input))).rejects.toBeInstanceOf(InvalidBackupError);
  expect(await createBackupPayload()).toEqual(before);
});

it("previews a legacy backup without writing, then replaces and round-trips v1", async () => {
  const original = await createBackupPayload();
  const preview = await readBackupFile(file(valid));
  expect(preview).toMatchObject({ habitCount: 1, recordCount: 1 });
  expect(await createBackupPayload()).toEqual(original);
  await preview.restore();
  expect(await createBackupPayload()).toMatchObject(valid);
  const restore = await readBackupFile(file({ version: 1, ...original }));
  await restore.restore();
  expect(await createBackupPayload()).toEqual(original);
});

it("preserves existing records when a write throws before it can be queued", async () => {
  const before = await createBackupPayload();
  const preview = await readBackupFile(file(valid));
  const spy = vi.spyOn(IDBObjectStore.prototype, "add").mockImplementationOnce(() => {
    throw new Error("Failed to queue write");
  });
  try {
    await expect(preview.restore()).rejects.toThrow("Failed to queue write");
  } finally {
    spy.mockRestore();
  }
  expect(await createBackupPayload()).toEqual(before);
});

it("rolls back both clears if IndexedDB aborts a replacement", async () => {
  const before = await createBackupPayload();
  const preview = await readBackupFile(file(valid));
  const add = IDBObjectStore.prototype.add;
  const spy = vi.spyOn(IDBObjectStore.prototype, "add").mockImplementationOnce(function (
    this: IDBObjectStore, value: unknown
  ) {
    const request = add.call(this, value);
    request.addEventListener("success", () => this.transaction.abort());
    return request;
  });
  try {
    await expect(preview.restore()).rejects.toThrow();
  } finally {
    spy.mockRestore();
  }
  expect(await createBackupPayload()).toEqual(before);
});

it("seeds once across concurrent calls without changing matching personal habits", async () => {
  const original = await createBackupPayload();
  const changed = vi.fn();
  const off = onDBEvent("tick:changed", changed);
  try {
    expect((await Promise.all([seedExample(), seedExample()])).sort()).toEqual([0, 4]);
    expect(changed).toHaveBeenCalledTimes(1);
  } finally {
    off();
  }
  const { habits, ticks } = await createBackupPayload();
  expect(habits).toHaveLength(5);
  expect(habits).toContainEqual(original.habits[0]);
  expect(ticks.filter((row) => row.habitId === original.habits[0].id)).toEqual(original.ticks);
});
