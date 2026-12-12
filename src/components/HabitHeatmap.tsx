import { useEffect, useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import { localDayISO } from "@/db/time";
import { getCellBackground } from "@/lib/heatmap";

type HeatmapProps = {
  history: Map<string, number>;
  start: string;
  today: string;
  hex: string;
  target: number;
};

function buildDays(start: string, today: string) {
  const cursor = new Date(`${start}T00:00:00`);
  const days = [];
  for (let iso = start; iso <= today; iso = localDayISO(cursor)) {
    const month = cursor.getDate() === 1 || iso === start ? format(cursor, "MMM") : "";
    days.push({ iso, month, weekday: (cursor.getDay() + 6) % 7 });
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

const keySteps: Record<string, number> = {
  ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1,
};

export function HabitHeatmap({ history, start, today, hex, target }: HeatmapProps) {
  const days = useMemo(() => buildDays(start, today), [start, today]);
  const [selected, setSelected] = useState<string>();
  const scroll = useRef<HTMLDivElement>(null);
  const active = selected && selected >= start && selected <= today ? selected : today;
  const colors = ["var(--muted)", ...[1, 2, 3, 4].map(level => getCellBackground(hex, level))];

  useEffect(() => {
    const viewport = scroll.current;
    if (!viewport) return;
    // Keep the current day visible when rotating a phone or resizing the window.
    const showLatest = () => { viewport.scrollLeft = viewport.scrollWidth; };
    showLatest();
    const observer = new ResizeObserver(showLatest);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [start, today]);

  return (
    <div className="space-y-3">
      <div className="flex gap-2 text-xs text-muted-foreground">
        <div className="grid auto-rows-4 gap-1 pt-6">
          <span>Mon</span>
          <span className="row-start-3">Wed</span>
          <span className="row-start-5">Fri</span>
          <span className="row-start-7">Sun</span>
        </div>
        <div ref={scroll} className="overflow-x-auto pb-2">
          <div
            className="grid w-max grid-flow-col auto-cols-4 grid-rows-[1rem_repeat(7,1rem)] gap-1 px-1 pt-1"
            onKeyDown={event => {
              const index = Number((event.target as HTMLElement).dataset.index);
              const step = keySteps[event.key];
              if (!step || !Number.isInteger(index)) return;
              event.preventDefault();
              const next = Math.min(days.length - 1, Math.max(0, index + step));
              event.currentTarget.querySelector<HTMLButtonElement>(`[data-index="${next}"]`)?.focus();
            }}
          >
            {days.map(({ iso, weekday, month }, index) => {
              const value = history.get(iso) ?? 0;
              const level = Math.min(4, Math.ceil(4 * value / target));
              const column = Math.floor((days[0].weekday + index) / 7) + 1;
              return (
                <button
                  key={iso}
                  type="button"
                  data-index={index}
                  tabIndex={iso === active ? 0 : -1}
                  aria-label={`${iso}, ${value} logged`}
                  aria-current={iso === today ? "date" : undefined}
                  className="relative size-4 rounded-[4px] focus-visible:outline-2 focus-visible:outline-offset-1"
                  style={{
                    gridRow: weekday + 2,
                    gridColumn: column,
                    backgroundColor: colors[level],
                    boxShadow: iso === active ? `0 0 0 1px var(--background), 0 0 0 2px ${hex}` : undefined,
                  }}
                  onPointerEnter={() => setSelected(iso)}
                  onClick={() => setSelected(iso)}
                  onFocus={() => setSelected(iso)}
                >
                  {month && (index === 0 || index >= 7) && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-0 text-[11px]"
                      style={{ top: `-${(weekday + 1) * 1.25}rem` }}
                    >{month}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <output className="text-foreground">
          {format(new Date(`${active}T00:00:00`), "EEE, MMM d, yyyy")} · {history.get(active) ?? 0} / {target}
        </output>
        <span className="flex items-center gap-1">
          Less
          {colors.map(color => <span key={color} className="size-3 rounded-sm" style={{ backgroundColor: color }} />)}
          More
        </span>
      </div>
    </div>
  );
}
