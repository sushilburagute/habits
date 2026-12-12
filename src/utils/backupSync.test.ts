import "fake-indexeddb/auto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createHabit, resetWorkspace } from "@/db/repo";
import { createBackupPayload, downloadBackup, readBackupFile, serializeBackup } from "./backup";
import { reviewFolder, type SyncFolder } from "./backupSync";
import { backupStatus, recordExport, setReminder, startReminder } from "./backupStatus";

const password = "a random test passphrase";

// Emulate two cloud-synced copies by cloning the directory contents and
// delivering concurrent writes out of order. Keep the real crypto and IndexedDB.
function directory(files = new Map<string, string>(), full = false) {
  const folder = {
    name: "Shared folder",
    async *keys() { yield* files.keys(); },
    async removeEntry(name: string) { files.delete(name); },
    async getFileHandle(name: string) {
      if (!files.has(name)) files.set(name, "");
      return {
        getFile: async () => new File([files.get(name)!], name),
        createWritable: async () => ({
          async write(text: string) {
            if (full) throw new DOMException("No free space", "QuotaExceededError");
            files.set(name, text);
          },
          async abort() {},
          async close() {},
        }),
      };
    },
  } as unknown as SyncFolder;
  return { folder, files };
}

function settings() {
  const values = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
}

beforeEach(async () => {
  await resetWorkspace();
  settings();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("still allows a download when browser preferences are blocked, releasing URLs after use", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("localStorage", {
    getItem() { throw new DOMException("Blocked"); },
    setItem() { throw new DOMException("Blocked"); },
  });
  const anchor = { click: vi.fn(), href: "", download: "" };
  vi.stubGlobal("document", { createElement: () => anchor });
  const release = vi.spyOn(URL, "revokeObjectURL");
  expect(setReminder(30)).toBe(false);
  expect(backupStatus()).toEqual({ due: false, interval: 7, last: 0 });
  await downloadBackup();
  expect(anchor.click).toHaveBeenCalledOnce();
  expect(anchor.download).toMatch(/^habit-heatmap-\d{4}-\d{2}-\d{2}\.json$/);
  expect(release).not.toHaveBeenCalled();
  vi.advanceTimersByTime(30_000);
  expect(release).toHaveBeenCalledWith(anchor.href);
});

it("rejects malformed files and short passphrases without queuing any writes", async () => {
  const { folder, files } = directory();
  await expect(reviewFolder(folder, "tiny")).rejects.toThrow("at least");
  await expect(serializeBackup(await createBackupPayload(), "tiny")).rejects.toThrow("at least");
  await expect(readBackupFile(new File(["{"], "broken.json"))).rejects.toThrow("valid JSON");
  await expect(readBackupFile(new File(['{"encryption":"unknown"}'], "bad.json"), password))
    .rejects.toThrow("Unknown encryption");
  expect(files.size).toBe(0);
});

it("round trips encrypted v2 schedules, rejects wrong passwords, and detects tampering", async () => {
  await createHabit({
    name: "Private walk", color: "teal", archived: true, weekdays: [2, 3], reminder: "07:10",
    routine: "Daybreak", pauses: [{ start: "2026-03-01", end: "2026-03-07" }],
  });
  const original = await createBackupPayload();
  const encoded = await serializeBackup(original, password);
  expect(encoded).not.toContain("Private walk");
  expect(encoded).not.toContain(password);
  const file = new File([encoded], "test.json");
  await expect(readBackupFile(file)).rejects.toThrow("passphrase");
  await expect(readBackupFile(file, "incorrect")).rejects.toThrow("Cannot unlock");
  const altered = JSON.parse(encoded);
  altered.data = (altered.data[0] === "A" ? "B" : "A") + altered.data.slice(1);
  await expect(readBackupFile(new File([JSON.stringify(altered)], "bad.json"), password))
    .rejects.toThrow("Cannot unlock");
  await resetWorkspace();
  await (await readBackupFile(file, password)).restore();
  expect(await createBackupPayload()).toEqual(original);
});

it("rejects invalid scheduling and stale previews without clearing the database", async () => {
  await createHabit({ name: "Morning", color: "rose" });
  const original = await createBackupPayload();
  const preview = await readBackupFile(new File([await serializeBackup(original)], "test.json"));
  await createHabit({ name: "Evening", color: "red" });
  await expect(preview.restore()).rejects.toThrow("changed since preview");
  original.habits[0].weekdays = [0, 9];
  await expect(readBackupFile(new File([await serializeBackup(original)], "invalid.json")))
    .rejects.toThrow("invalid");
  expect((await createBackupPayload()).habits).toHaveLength(2);
});

it("pushes, pulls, refuses stale updates, then identifies a clean shared copy", async () => {
  const { folder, files } = directory();
  await createHabit({ name: "Original", color: "amber" });
  const first = await reviewFolder(folder, password);
  expect(first.state).toEqual("new");
  await first.apply("local");
  expect([...files.values()][0]).not.toContain("Original");
  const old = await reviewFolder(folder, password);
  expect(old.state).toBe("same");
  await createHabit({ name: "Extra", color: "blue" });
  await expect(old.apply("local")).rejects.toThrow("changed");
  const second = await reviewFolder(folder, password);
  expect(second.state).toBe("push");
  await second.apply("local");
  await expect(second.apply("local")).rejects.toThrow("changed");
  await resetWorkspace();
  settings();
  const other = await reviewFolder(folder, password);
  expect(other.state).toBe("pull");
  await other.apply(other.copies[0].id);
  expect((await createBackupPayload()).habits).toHaveLength(2);
  expect((await reviewFolder(folder, password)).state).toBe("same");
  expect(files.size).toBe(2);
});

it("removes only its own empty placeholder after a failed write", async () => {
  const { folder, files } = directory(new Map([["user-file.txt", "keep"]]), true);
  const review = await reviewFolder(folder, password);
  await expect(review.apply("local")).rejects.toThrow("No free space");
  expect([...files.entries()]).toEqual([["user-file.txt", "keep"]]);
});

it("preserves concurrent branches, resolves a fork by explicit selection, and refuses damaged history", { timeout: 30000 }, async () => {
  const { folder, files } = directory();
  await createHabit({ name: "Shared", color: "amber" });
  await (await reviewFolder(folder, password)).apply("local");
  const offline = directory(new Map(files));
  await createHabit({ name: "Device A", color: "rose" });
  await (await reviewFolder(folder, password)).apply("local");
  await createHabit({ name: "Device B", color: "violet" });
  await (await reviewFolder(offline.folder, password)).apply("local");
  offline.files.forEach((data, name) => files.set(name, data));
  const conflict = await reviewFolder(folder, password);
  expect(conflict.state).toBe("conflict");
  expect(conflict.copies).toHaveLength(2);
  const target = conflict.copies.find(c => c.payload.habits.length === 2)!;
  await conflict.apply(target.id);
  expect((await createBackupPayload()).habits).toHaveLength(2);
  expect(files.size).toBe(4);
  expect((await reviewFolder(folder, password)).state).toBe("same");
  const initial = [...files.keys()][0];
  files.set(initial, "{}");
  await expect(reviewFolder(folder, password)).rejects.toThrow("damaged");
  files.delete(initial);
  await expect(reviewFolder(folder, password)).rejects.toThrow("damaged");
});

it("tracks backup reminders without attempting to store passphrases", () => {
  vi.stubGlobal("window", new EventTarget());
  vi.useFakeTimers();
  const now = Date.now();
  startReminder();
  expect(backupStatus().due).toBe(false);
  vi.setSystemTime(now + 8 * 86_400_000);
  expect(backupStatus().due).toBe(true);
  expect(setReminder(0)).toBe(true);
  expect(backupStatus().due).toBe(false);
  recordExport();
  expect(backupStatus().last).toBe(Date.now());
});
