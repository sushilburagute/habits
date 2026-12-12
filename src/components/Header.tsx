import { ReminderToggle } from "@/features/reminders/ReminderService";
import { Navigation } from "@/features/navigation/Navigation";
import { useState } from "react";
import { Search, PlusIcon } from "lucide-react";

import { BackupMenu } from "./BackupMenu";
import { WorkspaceMenu } from "./WorkspaceMenu";
import { WorkspaceFeedback, type MenuName, type MenuProps, type Notice } from "./WorkspaceFeedback";
import { ThemeToggle } from "./ThemeToggle";
import { Button } from "./ui/button";


type HeaderProps = {
  onCreateRequest: () => void;
  onCommands: () => void;
};

function WorkspaceTools() {
  const [busy, setBusy] = useState<MenuName | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const run: MenuProps["run"] = async (menu, action, fallback) => {
    setBusy(menu);
    setNotice(null);
    try {
      setNotice(await action());
    } catch {
      setNotice({ error: true, message: fallback });
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <WorkspaceMenu busy={busy} run={run} />
      <BackupMenu busy={busy} run={run} />
      <ThemeToggle><ReminderToggle onMessage={message => setNotice({message})} /></ThemeToggle>
      <WorkspaceFeedback notice={notice} onChange={setNotice} />
    </>
  );
}

export function Header({ onCreateRequest, onCommands }: HeaderProps) {
  return (
    <header className="mt-6 flex items-center justify-between gap-2 md:mt-12">
      <a href="#home" aria-label="Habits home" className="font-mono text-lg font-semibold tracking-tight md:text-xl">
        habits
      </a>
      <Navigation onCreate={onCreateRequest} />
      <div className="flex items-center gap-1 lg:gap-2">
        <Button variant="ghost" size="icon" aria-label="Quick actions" aria-keyshortcuts="Control+k Meta+k"
          title="Quick actions (Ctrl / Cmd + K)" onClick={onCommands}><Search /></Button>
        <WorkspaceTools />
        <Button onClick={onCreateRequest} className="hidden md:inline-flex">
          <PlusIcon /> Create habit
        </Button>
      </div>
    </header>
  );
}
