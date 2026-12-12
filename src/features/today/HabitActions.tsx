import { ArrowDown, ArrowUp, Archive, ArchiveRestore, Ellipsis, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Habit } from "@/db/database.type";

type Props = {
  habit: Habit;
  disabled: boolean;
  edit: () => void;
  archive: () => void;
  remove: () => void;
  up?: () => void;
  down?: () => void;
};

export function HabitActions({ habit, disabled, edit, archive, remove, up, down }: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon" variant="ghost" disabled={disabled} aria-label={`Manage ${habit.name}`}>
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={edit}><Pencil /> Edit habit</DropdownMenuItem>
        {(up || down) && (
          <>
            <DropdownMenuItem disabled={!up} onSelect={up}><ArrowUp /> Move up</DropdownMenuItem>
            <DropdownMenuItem disabled={!down} onSelect={down}><ArrowDown /> Move down</DropdownMenuItem>
          </>
        )}
        <DropdownMenuItem onSelect={archive}>
          {habit.archived ? <><ArchiveRestore /> Restore habit</> : <><Archive /> Archive habit</>}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={remove}><Trash2 /> Delete habit</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
