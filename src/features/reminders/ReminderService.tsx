import { useEffect, useState } from "react";
import { getAllHabits, getRangeMap } from "@/db/repo";
import { isDue, mondayOf, weeklyProgress } from "@/db/schedule";
import { localDayISO } from "@/db/time";
import { readSetting, writeSetting } from "@/utils/backupStatus";

import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

const preference = "habits:notifications";
const changed = "habits:notifications-changed";

async function toggleReminders() {
  if (readSetting(preference) === "on") {
    if (!writeSetting(preference, "off")) throw new Error("Site storage is blocked.");
  } else {
    if (!("Notification" in window)) throw new Error("This browser cannot show notifications here.");
    if (await Notification.requestPermission() !== "granted") throw new Error("Allow notifications in site settings to receive reminders.");
    if (!writeSetting(preference, "on")) throw new Error("Site storage is blocked.");
  }
  window.dispatchEvent(new Event(changed));
}

async function checkReminders() {
  if (readSetting(preference) !== "on" || !("Notification" in window) || Notification.permission !== "granted") return;
  const now = new Date();
  const today = localDayISO(now);
  const time = now.toTimeString().slice(0, 5);
  const due = (await getAllHabits()).filter(h => h.reminder === time && isDue(h, today));
  for (const habit of due) {
    const key = "habits:sent:" + habit.id;
    if (readSetting(key) === today) continue;
    const days = await getRangeMap(habit.id, mondayOf(today), today);
    if ((days[today] ?? 0) >= (habit.targetPerDay ?? 1)) continue;
    if (habit.weeklyGoal && weeklyProgress(habit, new Map(Object.entries(days)), today) >= habit.weeklyGoal) continue;
    const options = { body: habit.name, tag: habit.id, icon: "/icons/icon-96x96.png" };
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration?.active) await registration.showNotification("Time to check in", options);
    else new Notification("Time to check in", options);
    writeSetting(key, today);
  }
}

export function ReminderService() {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let timer: number;
    function schedule() {
      window.clearTimeout(timer);
      if (readSetting(preference) !== "on") return;
      const task = navigator.locks
        ? navigator.locks.request("habits-reminders", checkReminders)
        : checkReminders();
      void task.catch(() => setFailed(true));
      timer = window.setTimeout(schedule, 60_100 - (Date.now() % 60_000));
    }
    schedule();
    window.addEventListener(changed, schedule);
    window.addEventListener("storage", schedule);
    document.addEventListener("visibilitychange", schedule);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(changed, schedule);
      window.removeEventListener("storage", schedule);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, []);
  return failed ? <p role="alert">Could not check reminders. Check notifications and site storage.</p> : null;
}

export function ReminderToggle({ onMessage }: { onMessage: (message: string) => void }) {
  return (
    <DropdownMenuItem onSelect={() => {
      void toggleReminders().then(() => onMessage(readSetting(preference) === "on"
        ? "Reminders enabled while the tracker is open. Set a time in each habit."
        : "Reminders disabled.")).catch(error => onMessage(error.message));
    }}>
      {readSetting(preference) === "on" ? "Disable reminders" : "Enable reminders"}
    </DropdownMenuItem>
  );
}
