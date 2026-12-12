import { useState } from "react";
import { format } from "date-fns";
import { ChevronLeft, ChevronRight, Flame } from "lucide-react";

import { useHabits } from "@/hooks/useDB";
import { useStatsSummary } from "@/hooks/useStats";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NoHabitsPlaceholder } from "@/components/NoHabitsPlaceholder";
import { HABIT_COLOR_CONFIG } from "@/constants/colors";
import { monthOffset } from "@/features/insights/calendar";
import { monthRecap, type StatsSummary } from "@/features/insights/stats";
import { YearArtwork } from "@/features/insights/YearArtwork";
import { span } from "@/features/insights/trends";

const number = new Intl.NumberFormat("en");
const label = (date: string, pattern: string) => format(new Date(date + "T12:00:00"), pattern);

export function StatsView({ onCreateRequest }: { onCreateRequest: () => void }) {
  const { habits, isLoading } = useHabits();
  const summary = useStatsSummary(habits);

  if (isLoading || !summary) return <p role="status">Loading statistics…</p>;
  if (!habits.length) return <NoHabitsPlaceholder onCreateRequest={onCreateRequest} />;

  const metrics = [
    ["Total habits", summary.totalHabits],
    ["Total check-ins", summary.totalCompletions],
    ["Last 30 days", summary.completionsLast30],
    ["Active days", summary.activeDays],
  ] as const;
  const { atRisk, weeks } = summary.timeline;

  return (
    <div className="space-y-6 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold tracking-tight">Stats</h2>
        <YearArtwork summary={summary} />
      </div>
      <section>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {metrics.map(([title, value]) => (
            <div key={title} className="border-t pt-3">
              <dt className="text-sm text-muted-foreground">{title}</dt>
              <dd className="text-3xl font-semibold tracking-tight tabular-nums">{number.format(value)}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">
          Check-in totals include partial counts and archived habits.
          {summary.lastEntryDate && " Last active " + label(summary.lastEntryDate, "MMM d, yyyy") + "."}
        </p>
      </section>
      {atRisk.length > 0 && (
        <section>
          <h3 className="flex items-center gap-2 font-semibold"><Flame size={17} /> Streaks to extend today</h3>
          <ul className="mt-2 divide-y text-sm">
            {atRisk.map(row => (
              <li key={row.habit.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{row.habit.name}</span>
                <span className="font-mono text-muted-foreground">{span(row.habit, row.streakLength)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Recap summary={summary} />
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Week over week</CardTitle>
            <CardDescription>Check-ins compared with the same weekdays one week earlier.</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="space-y-4">
              {weeks.slice().reverse().map(week => (
                <li key={week.start} className="space-y-1.5">
                  <div className="flex flex-wrap justify-between gap-x-2 text-sm">
                    <span>{label(week.start, "MMM d")}{week.start !== week.end && " – " + label(week.end, "MMM d")}</span>
                    <span className="font-mono">{number.format(week.total)} <span className="text-muted-foreground">
                      ({week.delta > 0 ? "+" : ""}{number.format(week.delta)})</span></span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full bg-foreground" style={{ width: `${100 * week.total / Math.max(1, ...weeks.map(w => w.total))}%` }} />
                  </div>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>
      <section>
        <h3 className="text-xl font-semibold tracking-tight">Current streak leaderboard</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Meet your target on scheduled days or complete your weekly goal. Paused periods are skipped.
        </p>
        {summary.leagues.every(league => !league.champion) && (
          <p className="mt-4 text-sm">Reach a target to start your first streak.</p>
        )}
        {summary.leagues.map(({ weekly, champion, leaders }) => champion && (
          <div key={String(weekly)} className="mt-5">
            <h4 className="font-semibold">{weekly ? "Weekly goals" : "Scheduled days"}</h4>
            <p className="mt-1 mb-3 text-sm text-muted-foreground">
              Longest streak · {champion.habit.name} · {span(champion.habit, champion.longest)}
            </p>
            <ol className="divide-y">
              {leaders.map(({ habit, current, longest }) => (
                <li key={habit.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <span className="flex items-center gap-2">
                    <span className="size-2.5 shrink-0 rounded-xs" style={{ backgroundColor: HABIT_COLOR_CONFIG[habit.color].hex }} />
                    {habit.name}
                  </span>
                  <span className="font-mono">{span(habit, current)} <span className="text-muted-foreground">· Best {longest}</span></span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </section>
    </div>
  );
}

function Recap({ summary }: { summary: StatsSummary }) {
  const [offset, setOffset] = useState(0);
  const month = monthOffset(summary.today.slice(0, 7), offset);
  const recap = monthRecap(summary, month);
  const delta = recap.count - recap.before.count;
  return (
    <Card className="min-w-0">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle aria-live="polite">{label(month + "-01", "MMMM yyyy")} recap</CardTitle>
          <div className="flex gap-1">
            <Button size="icon" variant="outline" aria-label="Previous month" onClick={() => setOffset(offset - 1)}>
              <ChevronLeft />
            </Button>
            <Button size="icon" variant="outline" aria-label="Next month" disabled={!offset} onClick={() => setOffset(offset + 1)}>
              <ChevronRight />
            </Button>
          </div>
        </div>
        <CardDescription>
          {number.format(recap.count)} check-ins over {recap.active} active {recap.active === 1 ? "day" : "days"}.
          {" "}{delta === 0 ? "Level with" : `${number.format(Math.abs(delta))} ${delta > 0 ? "more" : "fewer"} than`} {recap.open ? "this far into last month" : "the previous month"}.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm font-medium">Days at or above the daily target</p>
        {recap.habits.length === 0 && <p className="text-sm text-muted-foreground">No targets reached this month.</p>}
        {recap.habits.slice(0, 5).map(({ habit, days }) => (
          <div key={habit.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>{habit.name}</span>
            <span className="flex items-center gap-2 font-mono">
              <span className="h-2 rounded-sm" style={{ width: days * 3, backgroundColor: HABIT_COLOR_CONFIG[habit.color].hex }} />
              {days}
            </span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
