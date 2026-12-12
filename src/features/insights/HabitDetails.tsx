import { useCallback } from "react";
import { Trophy } from "lucide-react";
import type { Habit } from "@/db/database.type";
import { getRangeMap } from "@/db/repo";
import type { DBEventName } from "@/db/sync";
import { useQuery } from "@/hooks/useDB";
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { analyze, span } from "./trends";

const events: DBEventName[] = ["tick:changed"];
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function HabitDetails({ habit, today }: { habit: Habit; today: string }) {
  const fetch = useCallback(async () => {
    const records = await getRangeMap(habit.id, "0001-01-01", today);
    return analyze(habit, new Map(Object.entries(records)), today);
  }, [habit, today]);
  const result = useQuery(fetch, events);
  const unit = habit.weeklyGoal ? "weeks" : "scheduled days";
  return (
    <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] gap-6 overflow-y-auto">
      <DialogHeader className="text-left">
        <DialogTitle className="pr-6 text-xl [overflow-wrap:anywhere]">{habit.name}</DialogTitle>
        <DialogDescription>
          {habit.weeklyGoal ? `Meet your daily target ${habit.weeklyGoal} days per week.` :
            "Each scheduled day counts when you meet its target."} Paused periods are excluded.
        </DialogDescription>
      </DialogHeader>
      {!result ? <p role="status">Loading history…</p> : (
        <>
          <dl className="grid grid-cols-2 gap-3">
            {([["Current streak", result.streak.current], ["Personal best", result.streak.longest]] as const).map(([label, count]) => (
              <div key={label}>
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="text-xl font-semibold">{span(habit, count)}</dd>
              </div>
            ))}
          </dl>
          <div className="space-y-3">
            <h3 className="font-semibold">Consistency</h3>
            {[result.current, result.previous].map(({ due, reached, percent }, i) => (
              <div key={i}>
                <div className="mb-1 flex flex-wrap justify-between gap-x-2 text-sm">
                  <span>{i ? "Previous 4 weeks" : "Last 4 full weeks"}</span>
                  <span className="font-mono">{percent === null ? "—" : `${reached}/${due} · ${percent}%`}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div className={i ? "h-full bg-muted-foreground" : "h-full bg-foreground"} style={{ width: `${percent ?? 0}%` }} />
                </div>
              </div>
            ))}
            <p className="text-sm text-muted-foreground">
              {result.delta !== null && (result.delta === 0 ? "Unchanged. " :
                `${result.delta > 0 ? "Up" : "Down"} ${Math.abs(result.delta)} percentage points. `)}
              Based on {unit} with the current target, excluding the open {habit.weeklyGoal ? "week" : "day"}.
            </p>
          </div>
          {(result.weak || result.chances > 0) && (
            <div className="space-y-2 text-sm">
              <h3 className="font-semibold">Patterns over eight weeks</h3>
              {result.weak && <p>Lowest completion on {weekdays[result.weak.weekday]}s. You met the target {result.weak.met} of {result.weak.due} times.</p>}
              {result.chances > 0 && <p>After a miss, you met the next target {result.recoveries} of {result.chances} times.</p>}
            </div>
          )}
          <div>
            <h3 className="mb-3 flex items-center gap-2 font-semibold"><Trophy size={16} /> Streak milestones</h3>
            <div className="flex flex-wrap gap-2">
              {(habit.weeklyGoal ? [1, 4, 12, 26, 52] : [1, 7, 30, 100, 365]).map(n => (
                <span key={n} className={`rounded-md border px-2 py-1 text-xs ${result.streak.longest >= n ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                  <span className="sr-only">{result.streak.longest >= n ? "Reached " : "Upcoming "}</span>{span(habit, n)}
                </span>
              ))}
            </div>
          </div>
        </>
      )}
    </DialogContent>
  );
}
