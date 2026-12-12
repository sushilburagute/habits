import { useEffect, useState } from "react";
import { onDBEvent, type DBEventName } from "../db/sync";
import { getAllHabits } from "../db/repo";
import { readTicks } from "./ticks";
import type { DailyTick } from "../db/database.type";
import { localDayISO } from "../db/time";

const habitEvents: DBEventName[] = ["habit:created", "habit:updated"];

export function useQuery<T>(query: () => Promise<T>, events: DBEventName[]) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<Error>();
  useEffect(() => {
    let revision = 0;
    const load = async () => {
      const request = ++revision;
      try {
        const result = await query();
        if (request === revision) setData(result);
      } catch (cause) {
        if (request === revision) setError(new Error("Could not read habit data.", { cause }));
      }
    };
    void load();
    const unsubscribe = events.map((event) => onDBEvent(event, load));
    return () => {
      revision++;
      unsubscribe.forEach((off) => off());
    };
  }, [query, events]);
  if (error) throw error;
  return data;
}

export function useLocalDay() {
  const [day, setDay] = useState(() => localDayISO(new Date()));
  useEffect(() => {
    let timer: number;
    function refresh() {
      const now = new Date();
      setDay(localDayISO(now));
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      window.clearTimeout(timer);
      timer = window.setTimeout(refresh, midnight.getTime() - now.getTime());
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return day;
}

export function useHabits() {
  const habits = useQuery(getAllHabits, habitEvents);
  return { habits: habits ?? [], isLoading: !habits };
}

export function useTicks(start?: string, end?: string) {
  const [snapshot, setSnapshot] = useState<{ start?: string; end?: string; rows: DailyTick[] }>();
  const [error, setError] = useState<Error>();
  useEffect(() => {
    let active = true;
    let current: DailyTick[] | undefined;
    // Serialize edits that arrive during the initial load or another read.
    let pending = Promise.resolve();
    function load(detail?: string) {
      pending = pending.then(async () => {
        if (!active) return;
        current = await readTicks(start, end, current, detail);
        if (active) setSnapshot({ start, end, rows: current });
      }).catch(cause => {
        if (active) setError(new Error("Could not load activity.", { cause }));
      });
    }
    load();
    const off = onDBEvent("tick:changed", load);
    return () => {
      active = false;
      off();
    };
  }, [start, end]);
  if (error) throw error;
  return snapshot && snapshot.start === start && snapshot.end === end ? snapshot.rows : undefined;
}
