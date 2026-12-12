export function localDayISO(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

// IndexedDB's compound key orders each habit's unique check-ins by day.
// Compare calendar dates at UTC midnight to avoid daylight-saving offsets.
export function streaksForDays(days: Iterable<string>, today: string) {
  let current = 0;
  let longest = 0;
  let lastMarkedOn: string | undefined;
  let previous = NaN;
  const dayMs = 86_400_000;
  for (const day of days) {
    if (day > today) break;
    const timestamp = Date.parse(day);
    current = timestamp - previous === dayMs ? current + 1 : 1;
    longest = Math.max(longest, current);
    previous = timestamp;
    lastMarkedOn = day;
  }
  // A streak through yesterday can still be extended today.
  if (Date.parse(today) - previous > dayMs) current = 0;
  return { current, longest, lastMarkedOn };
}
