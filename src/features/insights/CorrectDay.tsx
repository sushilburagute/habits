import { useState } from "react";
import { format } from "date-fns";
import type { Habit } from "@/db/database.type";
import { setTick } from "@/db/repo";
import { isDue } from "@/db/schedule";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = { habit: Habit; date: string; count: number; close: () => void };

export function CorrectDay({ habit, date, count, close }: Props) {
  const [value, setValue] = useState(String(count));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(next: number) {
    if (busy) return;
    setBusy(true);
    try {
      await setTick(habit.id, date, next);
      close();
    } catch {
      setError("Could not save this day. Check that the habit still exists and try again.");
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) close(); }}>
      <DialogContent className="w-[calc(100%-2rem)]">
        <DialogHeader>
          <DialogTitle className="pr-6 [overflow-wrap:anywhere]">{habit.name}</DialogTitle>
          <DialogDescription>
            {format(new Date(date + "T12:00:00"), "EEEE, MMMM d, yyyy")} · Target {habit.targetPerDay ?? 1}
            {!isDue(habit, date) && " · Outside the current schedule"}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={event => {
          event.preventDefault();
          void save(Number(value));
        }}>
          <div className="space-y-2">
            <Label htmlFor="correction">Check-ins</Label>
            <Input id="correction" type="number" inputMode="numeric" min={0} step={1}
              max={Number.MAX_SAFE_INTEGER} required value={value} onFocus={event => event.target.select()}
              onChange={event => setValue(event.target.value)} />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="gap-y-2">
            {count > 0 && <Button type="button" variant="ghost" disabled={busy} onClick={() => void save(0)}>
              Clear day
            </Button>}
            <Button type="button" variant="outline" disabled={busy} onClick={close}>Cancel</Button>
            <Button type="submit" disabled={busy || !value || count === Number(value)}>Save count</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
