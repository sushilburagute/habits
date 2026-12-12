const LAST_EXPORT = "habits:last-export";
const INTERVAL = "habits:reminder-days";
const FIRST_SEEN = "habits:backup-start";
export const STATUS_EVENT = "habits:backup-status";

export function readSetting(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeSetting(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    return false;
  }
  return true;
}

export function recordExport() {
  if (writeSetting(LAST_EXPORT, String(Date.now()))) window.dispatchEvent(new Event(STATUS_EVENT));
}

export function setReminder(days: number) {
  if (!writeSetting(INTERVAL, String(days))) return false;
  window.dispatchEvent(new Event(STATUS_EVENT));
  return true;
}

export function startReminder() {
  if (!readSetting(FIRST_SEEN)) writeSetting(FIRST_SEEN, String(Date.now()));
}

export function backupStatus() {
  const last = Number(readSetting(LAST_EXPORT));
  const interval = Number(readSetting(INTERVAL) ?? 7);
  const since = last || Number(readSetting(FIRST_SEEN)) || Date.now();
  return { last, interval, due: interval > 0 && Date.now() - since >= interval * 86_400_000 };
}
