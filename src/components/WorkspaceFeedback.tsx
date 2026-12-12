import { useEffect } from "react";
import { CheckCircle2, CircleAlert, X } from "lucide-react";
import { createPortal } from "react-dom";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";

export type Notice = { message: string; error?: boolean };
export type MenuName = "workspace" | "backup";
export type MenuProps = {
  busy: MenuName | null;
  run: (menu: MenuName, action: () => Promise<Notice | null>, fallback: string) => Promise<void>;
};

export function WorkspaceFeedback({
  notice,
  onChange,
}: {
  notice: Notice | null;
  onChange: (notice: Notice | null) => void;
}) {
  useEffect(() => {
    if (!notice || notice.error) return;
    const timer = window.setTimeout(() => onChange(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice, onChange]);

  if (!notice) return null;
  return createPortal(
    <div
      role={notice.error ? "alert" : "status"}
      className="fixed bottom-5 left-1/2 z-50 flex w-max max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-3 rounded-xl border bg-popover py-2 pr-2 pl-4 text-sm text-popover-foreground shadow-lg"
    >
      {notice.error
        ? <CircleAlert className="size-4 shrink-0 text-destructive" />
        : <CheckCircle2 className="size-4 shrink-0 text-emerald-500" />}
      <span className="max-w-sm">{notice.message}</span>
      <Button size="icon" variant="ghost" aria-label="Dismiss" onClick={() => onChange(null)}>
        <X />
      </Button>
    </div>,
    document.body
  );
}

export function ConfirmReplacement({
  title, description, action, onCancel, onConfirm,
}: {
  title: string;
  description: string;
  action: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onCancel(); }}>
      <DialogContent className="w-[calc(100%-2rem)]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description} Export a backup first to keep a copy.</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-y-2">
          <Button variant="outline" onClick={onCancel}>Cancel</Button>
          <Button variant="destructive" onClick={onConfirm}>{action}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
