import { useCallback, useEffect, useState } from "react";
import { onDBEvent, type DBEventName } from "../db/sync";
import { getAllHabits, getAllTicks, getAllToday } from "../db/repo";
import { localDayISO } from "../db/time";

const habitEvents: DBEventName[] = ["habit:created", "habit:updated"];
const tickEvents: DBEventName[] = ["tick:changed"];

function useQuery<T>(query: () => Promise<T>, events: DBEventName[]) {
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

export function useTodaySummary() {
  const day = useLocalDay();
  const query = useCallback(() => getAllToday(day), [day]);
  const rows = useQuery(query, tickEvents);
  return { rows: rows ?? [], isLoading: !rows };
}

export function useTicks() {
  return useQuery(getAllTicks, tickEvents);
}
