import { useRef, useState } from "react";
import { Download, Loader2, Upload } from "lucide-react";

import { downloadBackup, InvalidBackupError, readBackupFile } from "@/utils/backup";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfirmReplacement, type MenuProps } from "./WorkspaceFeedback";

type Preview = Awaited<ReturnType<typeof readBackupFile>>;

export function BackupMenu({ busy, run }: MenuProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<Preview | null>(null);

  const handleFile = (file: File) => {
    void run("backup", async () => {
      try {
        setPreview(await readBackupFile(file));
      } catch (error) {
        if (error instanceof InvalidBackupError) return { error: true, message: error.message };
        throw error;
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
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Backup and restore" disabled={!!busy}>
            {busy === "backup" ? <Loader2 className="motion-safe:animate-spin" /> : <Download />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-[180px]">
          <DropdownMenuItem
            onSelect={() => void run("backup", async () => {
              await downloadBackup();
              return { message: "Backup prepared. Check your downloads." };
            }, "Could not export your backup. Check browser storage access and try again.")}
          >
            <Download />
            Export backup
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => fileInputRef.current?.click()}>
            <Upload />
            Import backup
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {preview && (
        <ConfirmReplacement
          title="Replace this workspace?"
          description={`This backup contains ${preview.habitCount} ${preview.habitCount === 1 ? "habit" : "habits"} and ${preview.recordCount} daily ${preview.recordCount === 1 ? "record" : "records"}. Restoring it will replace all habits and history in this browser.`}
          action="Replace workspace"
          onCancel={() => setPreview(null)}
          onConfirm={() => {
            setPreview(null);
            void run("backup", async () => {
              await preview.restore();
              return { message: "Backup restored." };
            }, "Could not restore the backup. Check available browser storage and try again.");
          }}
        />
      )}
    </>
  );
}
