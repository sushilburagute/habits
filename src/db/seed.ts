import { groupYears } from "./yearIndex";
import { getDB } from "./index";
import { emitDBEvent } from "./sync";
import type { Habit } from "./database.type";
import { localDayISO } from "./time";

type HabitSeedDefinition = {
  name: string;
  color: Habit["color"];
  targetPerDay?: number;
  days: number;
  generator: (date: Date, offset: number) => number;
};

export async function seedExample() {
  const seeds: Array<HabitSeedDefinition> = [
    {
      name: "Morning Run",
      color: "emerald",
      targetPerDay: 1,
      days: 210,
      generator: (date) => {
        const day = date.getDay(); // 0 = Sunday
        return day === 0 ? 0 : 1;
      },
    },
    {
      name: "Meditation Breathwork",
      color: "violet",
      targetPerDay: 1,
      days: 160,
      generator: (_date, offset) => (offset % 2 === 0 ? 1 : 0),
    },
    {
      name: "Hydrate 2L",
      color: "blue",
      targetPerDay: 2,
      days: 120,
      generator: (_date, offset) => (offset % 3 === 0 ? 2 : 1),
    },
    {
      name: "Strength Training",
      color: "red",
      targetPerDay: 1,
      days: 90,
      generator: (date) => {
        const day = date.getDay();
        return day === 2 || day === 4 || day === 6 ? 1 : 0;
      },
    },
    {
      name: "Read 20 Pages",
      color: "amber",
      targetPerDay: 1,
      days: 365,
      generator: (date, offset) => {
        const day = date.getDay();
        if (day === 0) return offset % 4 === 0 ? 2 : 1;
        if (day === 6) return offset % 3 === 0 ? 2 : 1;
        return 1;
      },
    },
  ];

  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const now = Date.now();
  const examples = seeds.map((seed, index) => {
    const id = crypto.randomUUID();
    const ticks = [];
    for (let offset = seed.days - 1; offset >= 0; offset--) {
      const day = new Date(today);
      day.setDate(today.getDate() - offset);
      const count = seed.generator(day, seed.days - 1 - offset);
      if (count > 0) ticks.push({ habitId: id, date: localDayISO(day), count });
    }
    const habit: Habit = {
      id,
      name: seed.name,
      color: seed.color,
      targetPerDay: seed.targetPerDay,
      sortOrder: now + index,
      createdAt: now,
      updatedAt: now,
    };
    return { habit, ticks };
  });

  // Check names inside the write transaction so simultaneous tabs cannot seed twice.
  const db = await getDB();
  const tx = db.transaction(["habits", "ticks", "years"], "readwrite");
  const habits = tx.objectStore("habits");
  const ticks = tx.objectStore("ticks");
  const byName = habits.index("byName");
  const [added] = await Promise.all([
    Promise.all(examples.map(async (example) => {
      if (await byName.getKey(example.habit.name) !== undefined) return false;
      await Promise.all([
        habits.add(example.habit),
        ...groupYears(example.ticks).map(group => tx.objectStore("years").add(group)),
        ...example.ticks.map((tick) => ticks.add(tick)),
      ]);
      return true;
    })),
    tx.done,
  ]);
  const count = added.filter(Boolean).length;
  if (count) {
    emitDBEvent("habit:created", "demo");
    emitDBEvent("tick:changed", "demo");
  }
  return count;
}
