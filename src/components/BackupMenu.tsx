import { useEffect, useRef, useState } from "react";
import { Download, FolderSync, Loader2, LockKeyhole, Upload } from "lucide-react";

import { downloadBackup, InvalidBackupError, PasswordRequiredError, readBackupFile } from "@/utils/backup";
import { backupStatus, setReminder, startReminder, STATUS_EVENT } from "@/utils/backupStatus";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
  DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuPortal,
  DropdownMenuRadioGroup, DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";
import { ConfirmReplacement, type MenuProps } from "./WorkspaceFeedback";
import { BackupDialog, type BackupAction, type Preview } from "./BackupDialog";

export function BackupMenu({ busy, run }: MenuProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [action, setAction] = useState<BackupAction>();
  const [status, setStatus] = useState(backupStatus);
  const [storage, setStorage] = useState("Usage unavailable");

  useEffect(() => {
    startReminder();
    const refresh = () => setStatus(backupStatus());
    const exportEncrypted = () => setAction({ kind: "export" });
    window.addEventListener("habits:encrypt-backup", exportEncrypted);
    window.addEventListener(STATUS_EVENT, refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 3_600_000);
    return () => {
      window.removeEventListener("habits:encrypt-backup", exportEncrypted);
      window.removeEventListener(STATUS_EVENT, refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
      window.clearInterval(timer);
    };
  }, []);

  async function estimateStorage() {
    try {
      const { usage, quota } = await navigator.storage.estimate();
      if (usage === undefined || !quota) return;
      const used = (usage / 1_048_576).toFixed(1);
      const percent = Math.ceil(usage * 100 / quota);
      setStorage(`${used} MB used · ${percent}% of quota${percent >= 90 ? " · Nearly full" : ""}`);
    } catch {
      setStorage("Usage unavailable");
    }
  }

  const handleFile = (file: File) => {
    void run("backup", async () => {
      try {
        setPreview(await readBackupFile(file));
      } catch (error) {
        if (error instanceof PasswordRequiredError) setAction({ kind: "unlock", file });
        else if (error instanceof InvalidBackupError) return { error: true, message: error.message };
        else throw error;
      }
      return null;
    }, "Could not read the backup. Check that the file is available and try again.");
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) handleFile(file);
        }}
      />
      <DropdownMenu onOpenChange={open => { if (open) void estimateStorage(); }}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="relative" aria-label="Backup and restore"
            title={status.due ? "Backup due" : "Backup and restore"} disabled={!!busy}>
            {busy === "backup" ? <Loader2 className="motion-safe:animate-spin" /> : <Download />}
            {status.due && <span className="absolute top-1 right-1 size-2 rounded-full bg-amber-500" />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <div className="border-b px-2 py-2 text-xs leading-relaxed text-muted-foreground">
            {status.due && <p className="font-medium text-foreground">Time to back up your habits</p>}
            <p>{status.last ? `Last export · ${new Date(status.last).toLocaleDateString()}` : "No export yet"}</p>
            <p>{storage}</p>
          </div>
          <DropdownMenuItem onSelect={() => setAction({ kind: "export" })}>
            <LockKeyhole /> Encrypted backup
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => void run("backup", async () => {
              await downloadBackup();
              return { message: "Unencrypted backup prepared. Check your downloads." };
            }, "Could not export your backup. Check browser storage access and try again.")}
          >
            <Download /> Export backup <span className="ml-auto text-xs text-muted-foreground">Plain JSON</span>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => fileInputRef.current?.click()}>
            <Upload /> Import backup
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setAction({ kind: "sync" })}>
            <FolderSync /> Sync devices
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>Backup reminder</DropdownMenuSubTrigger>
            <DropdownMenuPortal>
              <DropdownMenuSubContent>
                <DropdownMenuRadioGroup value={String(status.interval)} onValueChange={value => {
                  const next = Number(value);
                  void run("backup", async () => setReminder(next)
                    ? { message: next ? `Backup reminder every ${next} days.` : "Backup reminders off." }
                    : { message: "Allow browser storage to change reminders.", error: true },
                  "Could not save reminder.");
                }}>
                  <DropdownMenuRadioItem value="7">Every 7 days</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="30">Every 30 days</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="0">Off</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuSubContent>
            </DropdownMenuPortal>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
      {action && <BackupDialog action={action} close={() => setAction(undefined)}
        preview={setPreview} done={message => void run("backup", async () => ({ message }), message)} />}
      {preview && (
        <ConfirmReplacement
          title="Replace this workspace?"
          description={`This backup contains ${preview.habitCount} ${preview.habitCount === 1 ? "habit" : "habits"} and ${preview.recordCount} daily ${preview.recordCount === 1 ? "record" : "records"}. Restoring it will replace all habits and history in this browser.`}
          action="Replace workspace"
          onCancel={() => setPreview(null)}
          onConfirm={() => {
            setPreview(null);
            void run("backup", async () => {
              try {
                await preview.restore();
                return { message: "Backup restored." };
              } catch (error) {
                if (error instanceof InvalidBackupError) return { message: error.message, error: true };
                throw error;
              }
            }, "Could not restore the backup. Check available browser storage and try again.");
          }}
        />
      )}
    </>
  );
}
