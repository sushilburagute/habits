import { memo, useRef, useState, type CSSProperties } from "react";

import { HABIT_COLOR_CONFIG } from "@/constants/colors";
import { HERO_HABITS } from "@/constants/landing";

const WEEKS = 53;
const DAYS_PER_WEEK = 7;

const HERO_HEX = HERO_HABITS.map((habit) => HABIT_COLOR_CONFIG[habit.color].hex);

type Cell = {
  index: number;
  date: Date;
  level: number;
  colorIndex: number;
  isFuture: boolean;
};

const dateLabel = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
const steps: Record<string, number> = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };

const Day = memo(function Day({ cell, paint, current }: {
  cell: Cell;
  paint?: number;
  current: boolean;
}) {
  const level = paint === undefined ? cell.level : 4;
  const color = paint ?? cell.colorIndex;
  return (
    <button
      type="button"
      disabled={cell.isFuture}
      tabIndex={current ? 0 : -1}
      data-day={cell.index}
      className="year-day"
      aria-label={`${dateLabel.format(cell.date)}, ${level ? HERO_HABITS[color].name : "empty"}`}
      style={{
        "--ink": HERO_HEX[color],
        "--strength": `${[0, 24, 50, 70, 92][level]}%`,
        "--height": `${level * 1.45}px`,
      } as CSSProperties}
    >
      <span />
    </button>
  );
});

export function YearGrid() {
  const [{ columns, monthLabels }] = useState(buildYear);
  const today = (WEEKS - 1) * 7 + columns[WEEKS - 1].filter(day => !day.isFuture).length - 1;
  const [cursor, setCursor] = useState(today);
  const [brush, setBrush] = useState(0);
  const [painted, setPainted] = useState<Record<number, number>>({});
  const drawing = useRef(false);

  function fill(target: EventTarget) {
    const index = Number((target as HTMLElement).dataset.day);
    if (!Number.isInteger(index) || index > today) return;
    setPainted(prev => prev[index] === brush ? prev : { ...prev, [index]: brush });
  }

  return (
    <div className="select-none">
      <div
        role="group"
        aria-label="Sample year. Use arrow keys to move and Space or Enter to fill a day."
        className="year-grid"
        onFocus={event => setCursor(Number(event.target.dataset.day))}
        onKeyDown={event => {
          const step = steps[event.key];
          if (!step) return;
          event.preventDefault();
          const next = Math.max(0, Math.min(today, cursor + step));
          event.currentTarget.querySelector<HTMLButtonElement>(`[data-day="${next}"]`)?.focus();
        }}
        onClick={event => fill(event.target)}
        onPointerDown={event => {
          if (event.pointerType !== "mouse" || event.button !== 0) return;
          drawing.current = true;
          fill(event.target);
        }}
        onPointerOver={event => {
          if (drawing.current && event.buttons === 1) fill(event.target);
        }}
        onPointerUp={() => drawing.current = false}
        onPointerCancel={() => drawing.current = false}
        onPointerLeave={() => drawing.current = false}
      >
        {columns.map((week, column) => (
          <div key={column} className="year-week">
            {week.map(cell => (
              <Day key={cell.index} cell={cell} current={cell.index === cursor} paint={painted[cell.index]} />
            ))}
            <span aria-hidden="true" className="year-month">{monthLabels[column]}</span>
          </div>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 font-mono text-xs text-muted-foreground">
        <div className="grid grid-cols-2 gap-x-5 sm:flex" role="group" aria-label="Choose a color">
          {HERO_HABITS.map((habit, index) => (
            <button key={habit.name} aria-pressed={brush === index} onClick={() => setBrush(index)}
              className="flex cursor-pointer items-center gap-2 py-2 hover:text-foreground aria-pressed:text-foreground">
              <span className="size-2.5 rounded-[3px]" style={{ background: HERO_HEX[index],
                boxShadow: brush === index ? `0 0 0 2px var(--background), 0 0 0 3px ${HERO_HEX[index]}` : undefined }} />
              {habit.name}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4">
          <span>tap or drag to fill a day</span>
          {Object.keys(painted).length > 0 && (
            <button className="cursor-pointer underline underline-offset-4" onClick={() => setPainted({})}>Reset demo</button>
          )}
        </div>
      </div>
    </div>
  );
}

function buildYear() {
  const today = new Date();
  today.setHours(23, 59, 59, 999);

  // End the grid on the Sunday of the current week, the way the app's heatmaps do.
  const end = new Date(today);
  end.setDate(end.getDate() + (6 - ((end.getDay() + 6) % 7)));
  const start = new Date(end);
  start.setDate(start.getDate() - (WEEKS * DAYS_PER_WEEK - 1));
  start.setHours(0, 0, 0, 0);

  const random = makeRandom(20260802);
  const columns: Array<Array<Cell>> = [];
  const monthLabels: Array<string> = [];
  let lastMonth = "";
  let colorIndex = 0;

  for (let column = 0; column < WEEKS; column++) {
    const week: Array<Cell> = [];
    for (let row = 0; row < DAYS_PER_WEEK; row++) {
      const index = column * DAYS_PER_WEEK + row;
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      const isFuture = date > today;

      // Hold a colour for a stretch of days so the year reads as habits taking
      // turns, rather than as confetti.
      if (random() > 0.93) colorIndex = Math.floor(random() * HERO_HEX.length);

      week.push({
        index,
        date,
        isFuture,
        colorIndex,
        level: isFuture ? 0 : pickLevel(column, row, random),
      });
    }
    columns.push(week);

    // Label a column only where a new month begins, so the axis reads as a timeline.
    const monthStart = week.find((cell) => cell.date.getDate() <= DAYS_PER_WEEK);
    const label = monthStart ? monthStart.date.toLocaleDateString("en", { month: "short" }) : "";
    monthLabels.push(label && label !== lastMonth ? label : "");
    if (label) lastMonth = label;
  }

  return { columns, monthLabels };
}

/**
 * A year that reads like a real one: thin at the start, denser as the habit
 * sticks, with two gaps where life got in the way.
 */
function pickLevel(column: number, row: number, random: () => number) {
  const onHoliday = (column >= 14 && column <= 16) || (column >= 33 && column <= 34);
  if (onHoliday) return random() > 0.82 ? 1 : 0;

  const isWeekend = row >= 5;
  const momentum = 0.58 + 0.38 * (column / (WEEKS - 1));
  const chance = isWeekend ? momentum * 0.72 : momentum;
  if (random() > chance) return 0;

  // Intensity climbs with momentum too, so later months read darker as well as fuller.
  const intensity = random() * (0.7 + 0.5 * (column / (WEEKS - 1)));
  if (intensity > 0.78) return 4;
  if (intensity > 0.52) return 3;
  if (intensity > 0.24) return 2;
  return 1;
}

function makeRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}
