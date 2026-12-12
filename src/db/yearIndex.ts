import type { DailyTick } from "./database.type";

// Compact read model. The tick store remains the canonical editable history.
// Values are month-day strings so the same record works for leap years.
export type YearCounts = { habitId: string; year: string; counts: Record<string, number> };

export function groupYears(rows: DailyTick[]) {
  const groups = new Map<string, YearCounts>();
  for (const { habitId, date, count } of rows) {
    const year = date.slice(0, 4);
    const key = year + habitId;
    let group = groups.get(key);
    if (!group) {
      group = { habitId, year, counts: {} };
      groups.set(key, group);
    }
    group.counts[date.slice(5)] = count;
  }
  return Array.from(groups.values());
}

interface YearStore {
  get(key: [string, string]): Promise<YearCounts | undefined>;
  put(value: YearCounts): Promise<unknown>;
  delete(key: [string, string]): Promise<unknown>;
}

export async function updateYear(store: YearStore, habitId: string, date: string, count: number) {
  const year = date.slice(0, 4);
  const key: [string, string] = [habitId, year];
  const { counts } = await store.get(key) ?? { counts: {} as Record<string, number> };
  if (count) counts[date.slice(5)] = count;
  else delete counts[date.slice(5)];
  if (Object.keys(counts).length) await store.put({ habitId, year, counts });
  else await store.delete(key);
}

export function expandYears(groups: YearCounts[], start = "", end = "9999-12-31") {
  const rows: DailyTick[] = [];
  for (const { habitId, year, counts } of groups) {
    for (const suffix of Object.keys(counts).sort()) {
      const date = year + "-" + suffix;
      if (date >= start && date <= end) rows.push({ habitId, date, count: counts[suffix] });
    }
  }
  return rows;
}
