import type { YearCounts } from "./yearIndex";
import type { DBSchema } from "idb";
import type { AppMeta, DailyTick, Habit, HabitId, ISODateDay } from "./database.type";

export interface HabitsDB extends DBSchema {
  habits: {
    key: HabitId;
    value: Habit;
    indexes: {
      byName: string;
      bySort: number;
    };
  };
  years: {
    key: [HabitId, string];
    value: YearCounts;
    indexes: { byYear: string };
  };
  ticks: {
    key: [HabitId, ISODateDay];
    value: DailyTick;
    indexes: {
      byDateHabit: [ISODateDay, HabitId];
    };
  };
  meta: {
    key: string; // "app"
    value: AppMeta;
  };
}
