import { memo, useCallback, useMemo, type KeyboardEvent, type ReactNode } from "react";
import {
  DndContext,
  type DragEndEvent,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { restrictToHorizontalAxis } from "@dnd-kit/modifiers";
import { CSS } from "@dnd-kit/utilities";
import { Check, Plus, Loader2, Undo2 } from "lucide-react";

import type { Habit, HabitId } from "@/db/database.type";
import { HABIT_COLOR_CONFIG } from "@/constants/colors";
import { cn } from "@/lib/utils";

type TodaySwipeListProps = {
  items: Array<{
    habit: Habit;
    count: number;
    target: number;
    weeklyCount?: number;
  }>;
  onMarkComplete: (habitId: HabitId) => void;
  onMarkIncomplete: (habitId: HabitId) => void;
  pending: Record<HabitId, boolean | undefined>;
  threshold?: number;
  actions: (habit: Habit, pending: boolean, above?: Habit, below?: Habit) => ReactNode;
};

const DEFAULT_THRESHOLD = 120;

export function TodaySwipeList({
  items,
  onMarkComplete,
  onMarkIncomplete,
  pending,
  actions,
  threshold = DEFAULT_THRESHOLD,
}: TodaySwipeListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 80, tolerance: 8 } })
  );

  const itemMap = useMemo(() => {
    const map = new Map<HabitId, TodaySwipeListProps["items"][number]>();
    for (const item of items) {
      map.set(item.habit.id, item);
    }
    return map;
  }, [items]);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, delta } = event;
      if (!active) return;
      const deltaX = Math.max(0, delta.x);
      const habitId = active.id as HabitId;
      const item = itemMap.get(habitId);
      if (!item) return;
      if (pending[habitId] === true) return;
      if (deltaX >= threshold && item.count < item.target) {
        onMarkComplete(habitId);
        return;
      }
      if (delta.x <= -threshold && item.count > 0) {
        onMarkIncomplete(habitId);
      }
    },
    [itemMap, onMarkComplete, onMarkIncomplete, pending, threshold]
  );

  return (
    <DndContext
      sensors={sensors}
      modifiers={[restrictToHorizontalAxis]}
      onDragEnd={handleDragEnd}
    >
      <div className="space-y-3">
        {items.map((item, index) => (
          <TodayRow key={item.habit.id} {...item}
            above={items[index - 1]?.habit} below={items[index + 1]?.habit}
            threshold={threshold} isPending={pending[item.habit.id] === true}
            onMarkComplete={onMarkComplete} onMarkIncomplete={onMarkIncomplete} actions={actions}
          />
        ))}
      </div>
    </DndContext>
  );
}

type SwipeHabitRowProps = {
  habit: Habit;
  count: number;
  target: number;
  weeklyCount?: number;
  threshold: number;
  isPending: boolean;
  onMarkComplete: () => void;
  onMarkIncomplete: () => void;
};

// Keep unchanged menus and draggable rows out of the check-in render path.
const TodayRow = memo(function TodayRow({
  above, below, onMarkComplete, onMarkIncomplete, actions, ...item
}: Omit<SwipeHabitRowProps, "onMarkComplete" | "onMarkIncomplete"> &
  Pick<TodaySwipeListProps, "onMarkComplete" | "onMarkIncomplete" | "actions"> & {
    above?: Habit; below?: Habit;
  }) {
  return (
    <div className="flex items-center gap-1">
      <SwipeHabitRow {...item}
        onMarkComplete={() => onMarkComplete(item.habit.id)}
        onMarkIncomplete={() => onMarkIncomplete(item.habit.id)}
      />
      {actions(item.habit, item.isPending, above, below)}
    </div>
  );
});

function SwipeHabitRow({
  habit,
  count,
  target,
  weeklyCount,
  threshold,
  isPending,
  onMarkComplete,
  onMarkIncomplete,
}: SwipeHabitRowProps) {
  const { listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: habit.id,
    disabled: isPending,
  });

  const rawTranslateX = transform?.x ?? 0;
  const palette = HABIT_COLOR_CONFIG[habit.color];
  const isComplete = count >= target;
  const canUndo = count > 0;
  const maxRight = isComplete ? 0 : threshold;
  const maxLeft = canUndo ? -threshold : 0;
  const clampedX = Math.max(maxLeft, Math.min(rawTranslateX, maxRight));
  const rightProgress = maxRight === 0 ? 0 : Math.max(0, clampedX) / threshold;
  const leftProgress = maxLeft === 0 ? 0 : Math.max(0, -clampedX) / threshold;

  const backgroundWidth = isComplete ? "100%" : `${Math.min(rightProgress * 100, 100)}%`;
  const undoWidth = `${Math.min(leftProgress * 100, 100)}%`;

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === "Backspace" || event.key === "Delete") {
        event.preventDefault();
        if (!isPending && canUndo) onMarkIncomplete();
      }
    },
    [canUndo, isPending, onMarkIncomplete]
  );

  return (
    <div className="relative min-w-0 flex-1 overflow-hidden rounded-xl select-none">
      <div className="absolute inset-0 overflow-hidden rounded-xl pointer-events-none">
        <div
          className="absolute inset-y-0 left-0 rounded-xl transition-all duration-150 ease-out"
          style={{
            width: backgroundWidth,
            backgroundColor: palette.hex,
            opacity: isComplete ? 0.45 : 0.18 + rightProgress * 0.4,
          }}
        />
        <div
          className="absolute inset-y-0 right-0 rounded-xl transition-all duration-150 ease-out"
          style={{
            width: undoWidth,
            backgroundColor: palette.hex,
            opacity: canUndo ? 0.18 + leftProgress * 0.4 : 0,
          }}
        />
      </div>
      <button
        type="button"
        ref={setNodeRef}
        {...listeners}
        onKeyDown={handleKeyDown}
        aria-disabled={isPending || isComplete}
        onClick={() => {
          if (!isPending && !isComplete) onMarkComplete();
        }}
        className={cn(
          "relative flex w-full items-center justify-between text-left focus-visible:outline-2 focus-visible:-outline-offset-2 gap-2 rounded-xl border border-border/60 bg-background px-3 py-4 shadow-sm transition-colors sm:px-4 [[data-density=compact]_&]:py-2",
          canUndo && "pr-14 sm:pr-14",
          !isComplete && "cursor-pointer",
          isComplete && "border-transparent bg-background/80"
        )}
        style={{
          transform: CSS.Translate.toString({
            x: clampedX,
            y: 0,
            scaleX: 1,
            scaleY: 1,
          }),
          transition: isDragging ? undefined : "transform 180ms ease",
          touchAction: "pan-y",
        }}
      >
        <div className="flex min-w-0 items-center gap-3 [overflow-wrap:anywhere]">
          <span
            aria-hidden="true"
            className="inline-flex h-3 w-3 shrink-0 rounded-full ring-1 ring-foreground/30"
            style={{ backgroundColor: palette.hex }}
          />
          <div>
            <p className="text-sm font-semibold text-foreground">{habit.name}</p>
            <p className="text-xs text-muted-foreground">
              Today {count} / {target}
              {habit.weeklyGoal && <span className="block sm:ml-2 sm:inline"> Week {weeklyCount} / {habit.weeklyGoal}</span>}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <SwipeIndicator
            rightProgress={rightProgress}
            leftProgress={leftProgress}
            isComplete={isComplete}
            isPending={isPending}
            color={palette.hex}
            canUndo={canUndo}
          />
        </div>
      </button>
      {canUndo && !isDragging && (
        <button
          type="button"
          aria-label={`Undo check-in for ${habit.name}`}
          disabled={isPending}
          onClick={onMarkIncomplete}
          className="absolute top-1/2 right-2 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Undo2 className="size-4" />
        </button>
      )}
    </div>
  );
}

function SwipeIndicator({
  rightProgress,
  leftProgress,
  isComplete,
  isPending,
  color,
  canUndo,
}: {
  rightProgress: number;
  leftProgress: number;
  isComplete: boolean;
  isPending: boolean;
  color: string;
  canUndo: boolean;
}) {
  if (isPending) {
    return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />;
  }
  if (leftProgress > 0 && canUndo) {
    return (
      <div className="flex items-center gap-1 text-xs font-medium text-foreground">
        <Undo2 className="h-4 w-4" style={{ color }} />
        <span>Undo</span>
      </div>
    );
  }
  if (isComplete) {
    return (
      <div className="flex items-center gap-1 text-xs font-semibold text-foreground">
        <Check className="h-5 w-5" style={{ color }} />
        <span className="sr-only sm:not-sr-only">Done</span>
      </div>
    );
  }
  if (rightProgress > 0) {
    return (
      <div className="flex items-center gap-1 text-xs font-medium text-foreground">
        <Plus className="h-4 w-4" style={{ color }} />
        <span>Swipe</span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-foreground">
      <Plus className="size-4" />
      <span className="sr-only sm:not-sr-only">Check in</span>
    </div>
  );
}
