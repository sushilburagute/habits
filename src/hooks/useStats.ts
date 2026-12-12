import { useMemo } from "react";
import type { Habit } from "@/db/database.type";
import { createStatsSelector } from "@/features/insights/stats";
import { useLocalDay, useTicks } from "./useDB";

export { summarize } from "@/features/insights/stats";

export function useStatsSummary(habits: Habit[]) {
  const ticks = useTicks();
  const day = useLocalDay();
  const select = useMemo(() => createStatsSelector(), []);
  return useMemo(
    () => ticks ? select(habits, ticks, day) : undefined,
    [habits, ticks, day, select]
  );
}
