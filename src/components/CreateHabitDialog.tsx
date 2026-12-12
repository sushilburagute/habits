import { useState } from "react";
import { Check, X } from "lucide-react";
import type { Habit, HabitColor } from "@/db/database.type";
import { createHabit, updateHabit, type HabitInput } from "@/db/repo";
import { localDayISO } from "@/db/time";
import { HabitValidationError } from "@/db/validation";
import { HABIT_COLOR_CHOICES } from "@/constants/colors";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type CreateHabitDialogProps = {
  open: boolean;
  habit?: Habit;
  onOpenChange: (open: boolean) => void;
};

const templates: HabitInput[] = [
  { name: "Read 20 pages", color: "amber", targetPerDay: 1, routine: "Evening" },
  { name: "Drink water", color: "blue", targetPerDay: 8 },
  { name: "Morning walk", color: "emerald", targetPerDay: 1, routine: "Morning" },
  { name: "Strength training", color: "rose", targetPerDay: 1, weeklyGoal: 3, routine: "Workout" },
];
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const schedules = ["Daily", "Specific days", "Days per week"] as const;
type Schedule = typeof schedules[number];

export function CreateHabitDialog({ open, habit, onOpenChange }: CreateHabitDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{habit ? "Edit habit" : "Create a habit"}</DialogTitle>
          <DialogDescription>
            {habit ? "Changes to the schedule or target recalculate past streaks. Logged counts stay intact."
              : "Start with a suggestion or enter your own habit."}
          </DialogDescription>
        </DialogHeader>
        {open && <HabitForm key={habit?.id} habit={habit} close={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function HabitForm({ habit, close }: { habit?: Habit; close: () => void }) {
  const [name, setName] = useState(habit?.name ?? "");
  const [color, setColor] = useState<HabitColor>(habit?.color ?? "blue");
  const [target, setTarget] = useState(habit?.targetPerDay?.toString() ?? "");
  const [schedule, setSchedule] = useState<Schedule>(habit?.weekdays ? "Specific days"
    : habit?.weeklyGoal ? "Days per week" : "Daily");
  const [days, setDays] = useState(habit?.weekdays ?? [1, 2, 3, 4, 5]);
  const [weekly, setWeekly] = useState(habit?.weeklyGoal?.toString() ?? "3");
  const [routine, setRoutine] = useState(habit?.routine ?? "");
  const [reminder, setReminder] = useState(habit?.reminder ?? "");
  const [pauses, setPauses] = useState(habit?.pauses ?? []);
  const [first, setFirst] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const scheduledToday = schedule !== "Specific days" || days.includes(new Date().getDay());

  function suggest(template: HabitInput) {
    setName(template.name);
    setColor(template.color);
    setTarget(String(template.targetPerDay));
    setRoutine(template.routine ?? "");
    setSchedule(template.weeklyGoal ? "Days per week" : "Daily");
    setWeekly(String(template.weeklyGoal ?? 3));
  }

  function changePause(index: number, field: "start" | "end", value: string) {
    setPauses(prev => prev.map((p, i) => i === index ? { ...p, [field]: value } : p));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    setError("");
    const input: HabitInput = {
      name, color, targetPerDay: target ? Number(target) : undefined,
      weekdays: schedule === "Specific days" ? days : undefined,
      weeklyGoal: schedule === "Days per week" ? Number(weekly) : undefined,
      routine: routine.trim() || undefined,
      reminder: reminder || undefined,
      pauses: pauses.length ? pauses : undefined,
    };
    try {
      if (habit) await updateHabit(habit.id, input);
      else await createHabit(input, first && scheduledToday);
      close();
    } catch (cause) {
      setError(cause instanceof HabitValidationError ? cause.message : "Could not save this habit. Check browser storage and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="space-y-5" onSubmit={submit}>
      {!habit && (
        <div className="flex flex-wrap gap-2">
          {templates.map(template => (
            <Button key={template.name} type="button" variant="outline" size="sm" onClick={() => suggest(template)}>
              {template.name}
            </Button>
          ))}
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="habit-name">Name</Label>
        <Input id="habit-name" autoFocus required placeholder="Read 20 pages" value={name} onChange={e => setName(e.target.value)} />
      </div>
      <fieldset>
        <legend className="text-sm font-medium">Color</legend>
        <div className="mt-2 flex flex-wrap gap-1">
          {HABIT_COLOR_CHOICES.map(option => (
            <button type="button" key={option.value} aria-label={option.label} title={option.label}
              aria-pressed={option.value === color} onClick={() => setColor(option.value)}
              className="grid size-9 cursor-pointer place-items-center rounded-full border-2 border-transparent aria-pressed:border-foreground">
              <span className="grid size-6 place-items-center rounded-full" style={{ backgroundColor: option.hex }}>
                {option.value === color && <Check className="size-4 text-white" />}
              </span>
            </button>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-[1fr_1.4fr] gap-3">
        <div className="space-y-2">
          <Label htmlFor="habit-target">Target per day</Label>
          <Input id="habit-target" type="number" min={1} max={Number.MAX_SAFE_INTEGER} step={1}
            placeholder="1" value={target} onChange={e => setTarget(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="habit-schedule">Schedule</Label>
          <select id="habit-schedule" value={schedule} className="h-9 w-full rounded-md border bg-background px-2 text-sm"
            onChange={e => setSchedule(e.target.value as Schedule)}>
            {schedules.map(s => <option key={s}>{s}</option>)}
          </select>
        </div>
      </div>
      {schedule === "Specific days" && (
        <div role="group" aria-label="Scheduled days" className="grid grid-cols-7 gap-1">
          {[1, 2, 3, 4, 5, 6, 0].map(day => (
            <button type="button" key={day} aria-label={weekdays[day]} aria-pressed={days.includes(day)}
              className="h-10 cursor-pointer rounded-md border text-xs aria-pressed:bg-foreground aria-pressed:text-background"
              onClick={() => setDays(prev => prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day])}>
              {weekdays[day].slice(0, 2)}
            </button>
          ))}
        </div>
      )}
      {schedule === "Days per week" && (
        <div className="space-y-2">
          <Label htmlFor="weekly-goal">Days per week</Label>
          <Input id="weekly-goal" type="number" min={1} max={7} required value={weekly} onChange={e => setWeekly(e.target.value)} />
          <p className="text-xs text-muted-foreground">Meet the daily target on this many days from Monday through Sunday. Streaks count weeks.</p>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="routine">Routine (optional)</Label>
          <Input id="routine" list="routines" placeholder="Morning" value={routine} onChange={e => setRoutine(e.target.value)} />
          <datalist id="routines">{["Morning", "Evening", "Workout"].map(r => <option key={r}>{r}</option>)}</datalist>
          <p className="text-xs text-muted-foreground">Matching names group habits in Today.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="reminder">Reminder (optional)</Label>
          <Input id="reminder" type="time" value={reminder} onChange={e => setReminder(e.target.value)} />
          <p className="text-xs text-muted-foreground">Enable reminders in settings. Keep the app open for alerts.</p>
        </div>
      </div>
      {habit && (
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">Vacation mode</legend>
          <p className="text-xs text-muted-foreground">Both dates are included. Paused days do not break a streak.</p>
          {pauses.map((pause, index) => (
            <div className="flex flex-wrap items-center gap-2" key={index}>
              <Input type="date" required aria-label={`Pause ${index + 1} start`} value={pause.start}
                className="min-w-32 flex-1" onChange={e => changePause(index, "start", e.target.value)} />
              <Input type="date" required aria-label={`Pause ${index + 1} end`} value={pause.end} min={pause.start}
                className="min-w-32 flex-1" onChange={e => changePause(index, "end", e.target.value)} />
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove pause ${index + 1}`}
                onClick={() => setPauses(prev => prev.filter((_, i) => i !== index))}><X /></Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => {
            const today = localDayISO(new Date());
            setPauses(prev => [...prev, { start: today, end: today }]);
          }}>Add pause</Button>
        </fieldset>
      )}
      {!habit && scheduledToday && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4" checked={first} onChange={e => setFirst(e.target.checked)} />
          Log my first check-in now
        </label>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={saving} onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving || !name.trim()}>{saving ? "Saving…" : habit ? "Save changes" : "Create habit"}</Button>
      </div>
    </form>
  );
}
