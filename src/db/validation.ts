import { HABIT_COLOR_CONFIG } from "@/constants/colors";
import type { Habit } from "./database.type";

export class HabitValidationError extends Error {}

export function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

// Apply the same invariants at the form, storage and backup boundaries.
export function validateHabit(habit: Habit) {
  if (!nonEmpty(habit.id) || !nonEmpty(habit.name)) throw new HabitValidationError("Enter a habit name.");
  if (!nonEmpty(habit.color) || !Object.hasOwn(HABIT_COLOR_CONFIG, habit.color)) {
    throw new HabitValidationError("Choose a habit color.");
  }
  if (!Number.isSafeInteger(habit.createdAt) || !Number.isSafeInteger(habit.updatedAt)
    || !Number.isFinite(habit.sortOrder)) throw new HabitValidationError("Invalid habit metadata.");
  if (habit.targetPerDay !== undefined && !isCount(habit.targetPerDay)) {
    throw new HabitValidationError("Use a positive whole number for the daily target.");
  }
  if (habit.archived !== undefined && typeof habit.archived !== "boolean") {
    throw new HabitValidationError("Invalid archive setting.");
  }
  if (habit.routine !== undefined && !nonEmpty(habit.routine)) throw new HabitValidationError("Enter a routine name.");
  if (habit.reminder !== undefined && (!nonEmpty(habit.reminder) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(habit.reminder))) {
    throw new HabitValidationError("Choose a valid reminder time.");
  }
  const { weekdays, weeklyGoal, pauses } = habit;
  if (weeklyGoal !== undefined && (!isCount(weeklyGoal) || weeklyGoal > 7 || weekdays !== undefined)) {
    throw new HabitValidationError("Choose a weekly target from 1 to 7 days or specific weekdays.");
  }
  if (weekdays !== undefined && (!Array.isArray(weekdays) || !weekdays.length ||
    weekdays.some(day => !Number.isInteger(day) || day < 0 || day > 6) || new Set(weekdays).size !== weekdays.length)) {
    throw new HabitValidationError("Choose at least one weekday.");
  }
  if (pauses !== undefined && (!Array.isArray(pauses) ||
    pauses.some(p => !p || !isDay(p.start) || !isDay(p.end) || p.end < p.start))) {
    throw new HabitValidationError("Choose a valid pause with an end on or after its start.");
  }
}
