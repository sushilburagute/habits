import { localDayISO } from "@/db/time";

export function dayOffset(day: string, offset: number) {
  const date = new Date(day + "T12:00:00");
  date.setDate(date.getDate() + offset);
  return localDayISO(date);
}

export function monthOffset(month: string, offset: number) {
  const date = new Date(month + "-01T12:00:00");
  date.setMonth(date.getMonth() + offset);
  return localDayISO(date).slice(0, 7);
}

export function historyRange(today: string, period: "week" | "year", page: number) {
  if (period === "year") {
    const year = Number(today.slice(0, 4)) - page;
    return { start: year + "-01-01", end: page ? year + "-12-31" : today };
  }
  const end = dayOffset(today, -84 * page);
  return { start: dayOffset(end, -83), end };
}

export function buildDays(start: string, end: string) {
  const cursor = new Date(start + "T12:00:00");
  const days = [];
  const monthName = new Intl.DateTimeFormat("en", { month: "short" });
  for (let iso = start; iso <= end; iso = localDayISO(cursor)) {
    const month = cursor.getDate() === 1 || iso === start ? monthName.format(cursor) : "";
    days.push({ iso, month, weekday: (cursor.getDay() + 6) % 7 });
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}
