import { groupYears } from "../db/yearIndex";
import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { getDB } from "../db";
import { readTicks } from "./ticks";

it("bounds dates inclusively and patches only changed compound keys", async () => {
  const db = await getDB();
  await db.clear("ticks");
  for (const habitId of ["a", "b:c"]) {
    for (const date of ["2025-02-01", "2025-02-02", "2025-02-03"]) {
      await db.put("ticks", { habitId, date, count: 1 });
    }
  }
  const start = "2025-02-02";
  const end = "2025-02-03";
  const all = await db.getAll("ticks");
  for (const group of groupYears(all)) await db.put("years", group);
  expect(await readTicks()).toEqual(all);
  expect(await readTicks("2025-01-01", "2025-02-02")).toHaveLength(4);
  const first = await readTicks(start, end);
  expect(first.map(t => t.habitId)).toEqual(["a", "a", "b:c", "b:c"]);
  const patch = (id: string) => readTicks(start, end, first, id);
  expect(await patch("a:2025-02-01")).toBe(first);
  expect(await patch("missing:2025-02-02")).toBe(first);
  await db.delete("ticks", ["b:c", start]);
  const second = await patch("b:c:" + start);
  expect(second).toHaveLength(3);
  expect(second[2]).toBe(first[3]);
  await db.put("ticks", { habitId: "b:c", date: start, count: 2 });
  const third = await readTicks(start, end, second, "b:c:" + start);
  expect(third[2].count).toBe(2);
  expect(third).toEqual(await readTicks(start, end));
  expect(await patch("b:c:" + start)).toEqual(third);
});
