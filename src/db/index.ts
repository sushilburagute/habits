import { groupYears } from "./yearIndex";
import { openDB, type IDBPDatabase } from "idb";
import type { HabitsDB } from "./schema.type";

export const DB_VERSION = 2;
let dbPromise: Promise<IDBPDatabase<HabitsDB>> | undefined;

export function workspaceMeta() {
  return {
    key: "app-habits" as const,
    dbVersion: DB_VERSION,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

export function openWorkspace(name: string, onClose?: () => void) {
  return new Promise<IDBPDatabase<HabitsDB>>((resolve, reject) => {
    let blocked = false;
    openDB<HabitsDB>(name, DB_VERSION, {
      upgrade(db, oldVersion, _newVersion, tx) {
        if (oldVersion < 1) {
          const habits = db.createObjectStore("habits", { keyPath: "id" });
          habits.createIndex("byName", "name");
          habits.createIndex("bySort", "sortOrder");
          const ticks = db.createObjectStore("ticks", { keyPath: ["habitId", "date"] });
          ticks.createIndex("byDateHabit", ["date", "habitId"], { unique: true });
          db.createObjectStore("meta", { keyPath: "key" });
        }
        if (oldVersion < 2) {
          // Schedule fields are optional. Earlier rows remain daily, active habits.
          // The ordered compound primary key already covers byHabitDate queries.
          if (oldVersion === 1 && (tx.objectStore("ticks").indexNames as DOMStringList).contains("byHabitDate")) {
            tx.objectStore("ticks").deleteIndex("byHabitDate");
          }
          const years = db.createObjectStore("years", { keyPath: ["habitId", "year"] });
          years.createIndex("byYear", "year");
          if (oldVersion === 1) {
            void tx.objectStore("ticks").getAll().then(rows =>
              Promise.all(groupYears(rows).map(group => years.add(group)))
            ).catch(error => {
              try { tx.abort(); } catch { /* A failed request may already have aborted it. */ }
              reject(error);
            });
          }
          const meta = tx.objectStore("meta");
          void meta.get("app-habits").then(existing => meta.put({
            ...(existing ?? workspaceMeta()), dbVersion: DB_VERSION,
          })).catch(reject);
        }
      },
      blocked() {
        blocked = true;
        reject(new Error("Close other Habits tabs and reload to finish upgrading storage."));
      },
      blocking(_current, _next, event) {
        (event.target as IDBDatabase).close();
        onClose?.();
      },
      terminated: onClose,
    }).then(db => {
      // IndexedDB cannot cancel a pending open after the blocked event.
      if (blocked) db.close();
      else resolve(db);
    }, reject);
  });
}

export function getDB() {
  const clear = () => { dbPromise = undefined; };
  return dbPromise ??= openWorkspace("habits", clear).catch(error => {
    clear();
    throw error;
  });
}
