import { memo, useEffect, useRef, useState, type CSSProperties } from "react";
import { format } from "date-fns";
import { HABIT_COLOR_CONFIG } from "@/constants/colors";
import type { Habit } from "@/db/database.type";
import { isDue } from "@/db/schedule";
import type { buildDays } from "@/features/insights/calendar";
import { CorrectDay } from "@/features/insights/CorrectDay";
import { getCellBackground } from "@/lib/heatmap";
import "./heatmap.css";

export type HeatmapProps = {
  habit: Habit;
  history: Map<string, number>;
  days: ReturnType<typeof buildDays>;
  today: string;
  raised: boolean;
};

const keySteps: Record<string, number> = {
  ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1,
};

const Tile = memo(function Tile({ iso, weekday, index, column, level, value, due, current, today }: {
  iso: string; weekday: number; index: number; column: number;
  level: number; value: number; due: boolean; current: boolean; today: boolean;
}) {
  return (
    <button
      type="button"
      data-index={index}
      data-day={iso}
      tabIndex={current ? 0 : -1}
      aria-label={`Edit ${iso}, ${value} logged${due ? "" : ", off schedule"}`}
      aria-current={today ? "date" : undefined}
      className="history-tile"
      style={{
        gridRow: weekday + 2, gridColumn: column,
        "--depth": `${level}px`, "--shade": `var(--tone-${level})`,
      } as CSSProperties}
    >
      <span aria-hidden="true" className={!due && !value ? "off-day" : undefined} />
    </button>
  );
});

export function HabitHeatmap({ history, days, today, habit, raised }: HeatmapProps) {
  const [selected, setSelected] = useState<string>();
  const [editing, setEditing] = useState<string>();
  const scroll = useRef<HTMLDivElement>(null);
  const end = days[days.length - 1].iso;
  const start = days[0].iso;
  const active = selected && selected >= start && selected <= end ? selected : end;
  const target = habit.targetPerDay ?? 1;
  const hex = HABIT_COLOR_CONFIG[habit.color].hex;
  const colors = ["var(--muted)", ...[1, 2, 3, 4].map(level => getCellBackground(hex, level))];

  useEffect(() => {
    const viewport = scroll.current;
    if (!viewport) return;
    const showLatest = () => { viewport.scrollLeft = viewport.scrollWidth; };
    showLatest();
    const observer = new ResizeObserver(showLatest);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [start, end]);

  return (
    <div className="history-size space-y-3" style={{
      "--habit-ink": hex, ...Object.fromEntries(colors.map((color, i) => ["--tone-" + i, color])),
    } as CSSProperties}>
      <div className="flex gap-2 text-xs text-muted-foreground" data-long={days.length > 250}>
        <div className="history-axis">
          <span>Mon</span>
          <span className="row-start-3">Wed</span>
          <span className="row-start-5">Fri</span>
          <span className="row-start-7">Sun</span>
        </div>
        <div ref={scroll} className="overflow-x-auto pb-2">
          <div
            className="history-columns"
            data-depth={raised ? "3d" : "flat"}
            onFocus={event => setSelected(event.target.dataset.day)}
            onPointerOver={event => {
              if (event.pointerType === "mouse") setSelected((event.target as HTMLElement).dataset.day);
            }}
            onClick={event => setEditing((event.target as HTMLElement).dataset.day)}
            onKeyDown={event => {
              const index = Number((event.target as HTMLElement).dataset.index);
              const step = keySteps[event.key];
              if (!step || !Number.isInteger(index)) return;
              event.preventDefault();
              const next = Math.min(days.length - 1, Math.max(0, index + step));
              event.currentTarget.querySelector<HTMLButtonElement>(`[data-index="${next}"]`)?.focus();
            }}
          >
            {days.map(({ iso, month }, index) => month && (index === 0 || index >= 7) && (
              <span key={iso} aria-hidden="true" className="pointer-events-none text-[11px]"
                style={{ gridRow: 1, gridColumn: Math.floor((days[0].weekday + index) / 7) + 1 }}>
                {month}
              </span>
            ))}
            {days.map(({ iso, weekday }, index) => {
              const value = history.get(iso) ?? 0;
              return (
                <Tile key={iso} iso={iso} weekday={weekday} index={index}
                  column={Math.floor((days[0].weekday + index) / 7) + 1}
                  level={Math.min(4, Math.ceil(4 * value / target))} value={value}
                  due={isDue(habit, iso)} current={active === iso} today={today === iso} />
              );
            })}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <output className="text-foreground">
          {format(new Date(active + "T12:00:00"), "EEE, MMM d, yyyy")} · {history.get(active) ?? 0} / {target}
          {!isDue(habit, active) && " · Off schedule"}
        </output>
        <span className="flex items-center gap-1">
          Less
          {colors.map(color => <span key={color} className="size-3 rounded-sm" style={{ backgroundColor: color }} />)}
          More
        </span>
      </div>
      {editing && <CorrectDay habit={habit} date={editing} count={history.get(editing) ?? 0}
        close={() => {
          setEditing(undefined);
          scroll.current?.querySelector<HTMLButtonElement>(`[data-day="${editing}"]`)?.focus();
        }} />}
    </div>
  );
}
