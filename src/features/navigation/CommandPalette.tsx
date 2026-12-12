import { useState } from "react";
import { useAppContext } from "@/contexts/AppContext";
import { links } from "@/constants/links";
import { adjustToday } from "@/db/repo";
import { planToday } from "@/features/today/plan";
import { mondayOf } from "@/db/schedule";
import { useHabits, useLocalDay, useTicks } from "@/hooks/useDB";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export function CommandPalette({ onClose, onCreate }: { onClose: () => void; onCreate: () => void }) {
  const { navigate } = useAppContext();
  const { habits, isLoading } = useHabits();
  const day = useLocalDay();
  const rows = useTicks(mondayOf(day), day);
  const loadingCounts = !rows;
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const due = Array.from(planToday(habits, rows ?? [], day, true).groups.values()).flat();
  const commands = [
    { label: "Create habit", run: onCreate },
    ...links.map(route => ({ label: "Go to " + route, run: () => navigate(route) })),
    { label: "Export encrypted backup", run: () => { window.dispatchEvent(new Event("habits:encrypt-backup")); } },
    ...due.map(({ habit: h }) => ({ label: "Check in · " + h.name, run: async () => {
        await adjustToday(h.id, 1);
        navigate("today");
      }})),
  ].filter(command => command.label.toLowerCase().includes(search.trim().toLowerCase()));

  async function select(index: number) {
    if (busy || !commands[index]) return;
    setBusy(true);
    try {
      await commands[index].run();
      onClose();
    } catch {
      setBusy(false);
      setError(true);
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent onKeyDown={event => {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("input, [data-command]"));
        const i = items.indexOf(event.target as HTMLElement);
        items[(i + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
      }}>
        <DialogTitle>Quick actions</DialogTitle>
        <DialogDescription className="sr-only">Search actions or habits. Enter runs the first match.</DialogDescription>
        <Input autoFocus readOnly={isLoading || loadingCounts} value={search} aria-label="Search actions" placeholder="Search actions or habits"
          onChange={event => setSearch(event.target.value)}
          onKeyDown={event => { if (event.key === "Enter" && !event.nativeEvent.isComposing) void select(0); }} />
        <div className="grid max-h-[45dvh] gap-1 overflow-auto">
          {commands.map(({ label }, i) => (
            <button data-command key={label + i} disabled={busy} onClick={() => void select(i)}
              className="rounded-lg px-3 py-2 text-left text-sm break-words hover:bg-muted focus:bg-muted first:bg-muted/60">{label}</button>
          ))}
          {!isLoading && !loadingCounts && !commands.length && <p role="status">No matching actions.</p>}
          {error && <p role="alert">Could not save the check-in. Check site storage and try again.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
