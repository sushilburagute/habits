import { expandYears } from "../db/yearIndex";
import { getDB } from "../db";
import type { DailyTick } from "../db/database.type";

function compare(a: DailyTick, b: DailyTick) {
  if (a.habitId !== b.habitId) return a.habitId < b.habitId ? -1 : 1;
  return a.date === b.date ? 0 : a.date < b.date ? -1 : 1;
}

// Match the primary key ordering used by streak calculations. Preserve unchanged
// records by reference so changing one day doesn't invalidate every habit.
export async function readTicks(start?: string, end?: string, previous?: DailyTick[], detail?: string) {
  const db = await getDB();
  const match = detail?.match(/^(.+):(\d{4}-\d\d-\d\d)$/);
  if (!previous || !match) {
    if (!start && !end) return expandYears(await db.getAll("years"));
    if (start && end && Date.parse(end) - Date.parse(start) >= 7 * 86_400_000) {
      const range = IDBKeyRange.bound(start.slice(0, 4), end.slice(0, 4));
      const years = await db.getAllFromIndex("years", "byYear", range);
      return expandYears(years, start, end).sort(compare);
    }
    const range = IDBKeyRange.bound([start ?? ""], [end ?? "9999-12-31", []]);
    const rows = await db.getAllFromIndex("ticks", "byDateHabit", range);
    return rows.sort(compare);
  }

  const [, habitId, date] = match;
  if ((start && date < start) || (end && date > end)) return previous;
  const row = await db.get("ticks", [habitId, date]);
  const key = { habitId, date, count: 0 };
  let low = 0;
  let high = previous.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (compare(previous[middle], key) < 0) low = middle + 1;
    else high = middle;
  }
  const found = low < previous.length && compare(previous[low], key) === 0;
  if (!found && !row) return previous;
  const next = previous.slice();
  next.splice(low, found ? 1 : 0, ...(row ? [row] : []));
  return next;
}
