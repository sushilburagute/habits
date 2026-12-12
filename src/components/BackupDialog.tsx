import { useState, type FormEvent } from "react";
import { downloadBackup, InvalidBackupError, readBackupFile, type HabitBackupPayload } from "@/utils/backup";
import { MIN_PASSWORD } from "@/utils/backupCrypto";
import type { FolderReview, SyncFolder } from "@/utils/backupSync";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "./ui/dialog";

export type Preview = Awaited<ReturnType<typeof readBackupFile>>;
export type BackupAction = { kind: "export" } | { kind: "unlock"; file: File } | { kind: "sync" };

const explanations = {
  export: "Keep this passphrase somewhere safe. You’ll need it to restore the file. Habits can’t recover it.",
  unlock: "Enter the passphrase saved with your backup to preview its contents.",
  sync: "Pick a dedicated folder shared between your devices, such as a synced drive. Use the same passphrase on each device. Run this again after changes. Keep all snapshots in the folder.",
};

const states = {
  new: "No snapshots found. Check that the folder has finished syncing before creating the first one.",
  same: "Your habits and daily records match the folder.",
  push: "This device has changes. Publish a new encrypted snapshot to share them.",
  pull: "The folder has changes. Replace this workspace with the folder copy.",
  conflict: "These copies differ. Choose one to keep. Other snapshots stay in the folder. Changes won’t be merged.",
};

function summary(payload: HabitBackupPayload) {
  return `${payload.habits.length} habits · ${payload.ticks.length} daily records`;
}

const picker = (window as Window & {
  showDirectoryPicker?: (options: { mode: "readwrite" }) => Promise<SyncFolder>;
}).showDirectoryPicker;

export function BackupDialog({ action, preview, done, close }: {
  action: BackupAction;
  preview: (data: Preview) => void;
  done: (message: string) => void;
  close: () => void;
}) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [review, setReview] = useState<FolderReview>();
  const [choice, setChoice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const unlock = action.kind === "unlock";
  const sync = action.kind === "sync";
  const unsupported = sync && !picker;
  const needsConfirm = action.kind === "export" || review?.state === "new";
  const replaces = review && choice && choice !== "local";
  const button = !review ? sync ? "Choose folder" : unlock ? "Preview backup" : "Download encrypted file"
    : replaces ? "Replace this workspace" : review.state === "same" ? "Done" : "Publish snapshot";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");
    if (needsConfirm && password !== confirm) return setError("The passphrases don’t match.");
    setBusy(true);
    try {
      if (action.kind === "unlock") {
        preview(await readBackupFile(action.file, password));
      } else if (action.kind === "export") {
        await downloadBackup(undefined, password);
        done("Encrypted backup prepared. Check your downloads.");
      } else if (review) {
        await review.apply(choice);
        done("Workspace matches the selected folder snapshot. Let your drive finish syncing.");
      } else if (picker) {
        const folder = await picker.call(window, { mode: "readwrite" });
        const { reviewFolder } = await import("@/utils/backupSync");
        const next = await reviewFolder(folder, password);
        setReview(next);
        setChoice(next.state === "conflict" ? "" : next.state === "pull" ? next.copies[0].id : "local");
        return;
      }
      close();
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      setError(cause instanceof InvalidBackupError ? cause.message
        : "Could not complete this operation. Check file access and available storage.");
      setReview(undefined);
      setConfirm("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) close(); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{sync ? "Sync devices" : unlock ? "Unlock backup" : "Encrypted backup"}</DialogTitle>
          <DialogDescription>
            {unsupported ? "This browser can’t access a shared folder. Export an encrypted backup, then import it on your other device."
              : review ? states[review.state] : explanations[action.kind]}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          {review && (
            <div className="space-y-2 text-sm">
              <p className="break-all">Folder · {review.folder}</p>
              {review.state === "conflict" ? (
                <fieldset className="space-y-2">
                  <legend className="font-medium">Keep this copy</legend>
                  {[{ id: "local", payload: review.local, timestamp: 0 }, ...review.copies].map(copy => (
                    <label key={copy.id} className="flex cursor-pointer items-center gap-3 rounded-lg border p-3">
                      <input type="radio" name="copy" value={copy.id} checked={choice === copy.id}
                        onChange={() => setChoice(copy.id)} />
                      <span className="min-w-0">
                        {copy.id === "local" ? "This device" : `${new Date(copy.timestamp).toLocaleString()} · ${copy.id.slice(0, 8)}`}
                        <span className="block text-muted-foreground">{summary(copy.payload)}</span>
                        <span className="block truncate">{copy.payload.habits.slice(0, 3).map(h => h.name).join(", ")}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>
              ) : (
                <>
                  <p>This device · {summary(review.local)}</p>
                  {review.copies[0] && <p>Folder · {summary(review.copies[0].payload)}</p>}
                </>
              )}
              {replaces && <p className="font-medium">All habits and history on this device will be replaced. Cancel and export a backup first to keep local changes.</p>}
            </div>
          )}
          {!unsupported && !review && (
            <div className="space-y-2">
              <Label htmlFor="backup-key">Passphrase</Label>
              <Input required id="backup-key" type="password" autoComplete={unlock || sync ? "current-password" : "new-password"}
                minLength={unlock ? 1 : MIN_PASSWORD} value={password} onChange={e => setPassword(e.target.value)}
                disabled={busy} />
              {!unlock && <p className="text-xs text-muted-foreground">At least {MIN_PASSWORD} characters. Habits never stores it.</p>}
            </div>
          )}
          {needsConfirm && (
            <div className="space-y-2">
              <Label htmlFor="backup-repeat">Confirm passphrase</Label>
              <Input required id="backup-repeat" type="password" autoComplete="new-password"
                value={confirm} onChange={e => setConfirm(e.target.value)} disabled={busy} />
            </div>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="gap-y-2">
            <Button type="button" variant="outline" disabled={busy} onClick={close}>{unsupported ? "Close" : "Cancel"}</Button>
            {!unsupported && <Button type="submit" disabled={busy || (!!review && !choice)}
              variant={replaces ? "destructive" : "default"}>{busy ? "Working…" : button}</Button>}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
