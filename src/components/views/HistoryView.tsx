import { useMemo, useState } from "react";
import { Box, ChevronLeft, ChevronRight } from "lucide-react";
import { format } from "date-fns";
import { useHabits, useLocalDay, useTicks } from "@/hooks/useDB";
import { buildDays, historyRange } from "@/features/insights/calendar";
import { HabitCard } from "@/components/HabitCard";
import { HabitCardSkeleton } from "@/components/HabitCardSkeleton";
import { NoHabitsPlaceholder } from "@/components/NoHabitsPlaceholder";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type HistoryProps = {
  onCreateRequest: () => void;
  period: "week" | "year";
};

const groupSize = 6;

export function HistoryView({ onCreateRequest, period }: HistoryProps) {
  const { habits, isLoading } = useHabits();
  const today = useLocalDay();
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(groupSize);
  const [filter, setFilter] = useState("");
  const [raised, setRaised] = useState(() => {
    try { return localStorage.getItem("habits:depth") === "3d"; }
    catch { return false; }
  });
  const { start, end } = historyRange(today, period, page);
  const ticks = useTicks(start, end);
  const days = useMemo(() => buildDays(start, end), [start, end]);
  const history = useMemo(() => {
    const data = new Map<string, Map<string, number>>();
    for (const tick of ticks ?? []) {
      if (tick.date < start || tick.date > end || tick.count <= 0) continue;
      const entries = data.get(tick.habitId) ?? new Map<string, number>();
      entries.set(tick.date, tick.count);
      data.set(tick.habitId, entries);
    }
    return data;
  }, [ticks, start, end]);

  if (!isLoading && !habits.length) return <NoHabitsPlaceholder onCreateRequest={onCreateRequest} />;

  const matches = habits.filter(habit => habit.name.toLowerCase().includes(filter.trim().toLowerCase()));
  const label = period === "year" ? start.slice(0, 4)
    : format(new Date(start + "T12:00:00"), "MMM d, yy") + " – " + format(new Date(end + "T12:00:00"), "MMM d, yy");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" disabled={start < "1001-01-01"}
            aria-label={period === "year" ? "Previous year" : "Previous 12 weeks"} onClick={() => setPage(page + 1)}>
            <ChevronLeft />
          </Button>
          <h2 className="text-sm font-semibold tabular-nums" aria-live="polite">{label}</h2>
          <Button variant="outline" size="icon" disabled={!page}
            aria-label={period === "year" ? "Next year" : "Next 12 weeks"} onClick={() => setPage(page - 1)}>
            <ChevronRight />
          </Button>
        </div>
        <div className="flex gap-2">
          {page > 0 && <Button variant="ghost" onClick={() => setPage(0)}>Today</Button>}
          <Button aria-pressed={raised} variant={raised ? "default" : "outline"} onClick={() => {
            setRaised(!raised);
            try { localStorage.setItem("habits:depth", raised ? "flat" : "3d"); }
            catch { /* Keep this choice in memory when browser storage is restricted. */ }
          }}>
            <Box /> 3D
          </Button>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        Select a square to correct a count. Use the arrow keys to explore days.
      </p>
      {(habits.length > groupSize || filter) && (
        <Input type="search" placeholder="Find a habit" aria-label="Find a habit" value={filter}
          onChange={event => { setFilter(event.target.value); setLimit(groupSize); }} />
      )}
      {isLoading || !ticks ? <HabitCardSkeleton /> : (
        <>
          {!matches.length && <p role="status">No matching habits.</p>}
          {matches.slice(0, limit).map(habit => (
            <HabitCard key={habit.id} habit={habit} history={history.get(habit.id) ?? new Map()}
              days={days} today={today} raised={raised} />
          ))}
          {matches.length > limit && (
            <Button variant="outline" onClick={() => setLimit(limit + groupSize)}>
              Show more ({matches.length - limit} remaining)
            </Button>
          )}
        </>
      )}
    </div>
  );
}
