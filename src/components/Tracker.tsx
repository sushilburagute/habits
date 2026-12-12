import { useEffect, useState } from "react";
import type { Habit } from "@/db/database.type";
import { Container } from "./Container";
import { Header } from "./Header";
import { Dashboard } from "./Dashboard";
import { CreateHabitDialog } from "./CreateHabitDialog";
import { ErrorBoundary } from "./ErrorBoundary";
import { useAppContext } from "@/contexts/AppContext";
import { CommandPalette } from "@/features/navigation/CommandPalette";
import { ReminderService } from "@/features/reminders/ReminderService";

export default function Tracker() {
  const [editor, setEditor] = useState<Habit | "new" | null>(null);
  const [commands, setCommands] = useState(false);
  const { route } = useAppContext();
  const create = () => setEditor("new");

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      if (event.repeat || document.querySelector('[role="dialog"]')) return;
      setCommands(true);
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);

  return (
    <Container>
      <Header onCreateRequest={create} onCommands={() => setCommands(true)} />
      <h1 className="sr-only">Habits · {route}</h1>
      <ReminderService />
      <ErrorBoundary key={route} dashboard>
        <Dashboard onCreateRequest={create} onEditRequest={setEditor} />
        {commands && <CommandPalette onClose={() => setCommands(false)} onCreate={create} />}
      </ErrorBoundary>
      {editor && <CreateHabitDialog open habit={editor === "new" ? undefined : editor}
        onOpenChange={open => { if (!open) setEditor(null); }} />}
    </Container>
  );
}
