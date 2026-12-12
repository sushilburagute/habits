import { useState } from "react";
import { Database, Loader2, Sparkles, Trash2 } from "lucide-react";

import { seedExample } from "@/db/seed";
import { resetWorkspace } from "@/db/repo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { ConfirmReplacement, type MenuProps } from "./WorkspaceFeedback";

export function WorkspaceMenu({ busy, run }: MenuProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Workspace tools" disabled={!!busy}>
            {busy === "workspace" ? <Loader2 className="motion-safe:animate-spin" /> : <Database />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-[200px]">
          <DropdownMenuItem
            onSelect={() => void run("workspace", async () => {
              const count = await seedExample();
              return {
                message: count
                  ? `Added ${count} demo ${count === 1 ? "habit" : "habits"}.`
                  : "All demo habit names are already in use. Nothing changed.",
              };
            }, "Could not add demo data. Check browser storage and try again.")}
          >
            <Sparkles className="text-indigo-500" />
            Seed demo data
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onSelect={() => setConfirmReset(true)}
          >
            <Trash2 />
            Reset workspace
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {confirmReset && (
        <ConfirmReplacement
          title="Reset this workspace?"
          description="This permanently deletes all habits and history from this browser."
          action="Delete all habits"
          onCancel={() => setConfirmReset(false)}
          onConfirm={() => {
            setConfirmReset(false);
            void run("workspace", async () => {
              await resetWorkspace();
              return { message: "Workspace reset." };
            }, "Could not reset the workspace. Check browser storage access and try again.");
          }}
        />
      )}
    </>
  );
}
