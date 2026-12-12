// Derived progress for Perfil and Programa, computed from the catalog and the
// user's completions (context/Session). Pure, so it is unit tested.
import { Day, Month, Program, Week, allDays } from './content';
import type { Completion } from '../services/progress.service';

export interface ProgramProgress {
  program: Program;
  done: number;
  total: number;
  fraction: number;
  /** First day not done, with its month/week; undefined once the program is finished. */
  next?: { day: Day; week: Week; month: Month };
}

export interface WeekDot {
  label: string; // L M X J V S D
  state: 'done' | 'today' | 'rest' | 'pending';
}

export interface ThisWeek {
  program: Program;
  week: Week;
  done: number;
  total: number;
  dots: WeekDot[];
}

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

// Which weekday each program day falls on, by training days per week.
const SCHEDULE: Record<number, number[]> = {
  1: [0],
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 3, 4],
  6: [0, 1, 2, 3, 4, 5],
  7: [0, 1, 2, 3, 4, 5, 6],
};

export function programProgress(program: Program, completed: Set<string>): ProgramProgress {
  const days = allDays(program);
  const done = days.filter((d) => completed.has(d.id)).length;
  let next: ProgramProgress['next'];
  outer: for (const month of program.months)
    for (const week of month.weeks)
      for (const day of week.days)
        if (!completed.has(day.id)) {
          next = { day, week, month };
          break outer;
        }
  return { program, done, total: days.length, fraction: days.length ? done / days.length : 0, next };
}

/** Programs started but not finished, most advanced first. */
export function activePrograms(programs: Program[], completed: Set<string>): ProgramProgress[] {
  return programs
    .map((p) => programProgress(p, completed))
    .filter((p) => p.done > 0 && p.done < p.total)
    .sort((a, b) => b.fraction - a.fraction);
}

export interface FinishedProgram {
  program: Program;
  finishedAt: Date;
  /** Calendar days from the first to the last workout, both included. */
  days: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export function finishedPrograms(programs: Program[], completions: Completion[]): FinishedProgram[] {
  const at = new Map(completions.map((c) => [c.dayId, new Date(c.completedAt)]));
  return programs
    .flatMap((program) => {
      const dates = allDays(program).map((d) => at.get(d.id));
      if (!dates.length || dates.some((d) => !d)) return [];
      const times = (dates as Date[]).map((d) => d.getTime());
      const first = new Date(Math.min(...times));
      const last = new Date(Math.max(...times));
      return [{ program, finishedAt: last, days: Math.round((startOfDay(last) - startOfDay(first)) / DAY_MS) + 1 }];
    })
    .sort((a, b) => b.finishedAt.getTime() - a.finishedAt.getTime());
}

export function totals(programs: Program[], completions: Completion[]) {
  const byId = new Map(programs.flatMap(allDays).map((d) => [d.id, d]));
  let workouts = 0;
  let minutes = 0;
  for (const c of completions) {
    const day = byId.get(c.dayId);
    if (!day) continue;
    workouts++;
    // The time actually spent when recorded, else the day's planned length.
    minutes += c.durationSeconds ? Math.round(c.durationSeconds / 60) : day.minutes;
  }
  return { workouts, minutes, average: workouts ? Math.round(minutes / workouts) : 0 };
}

/** Rest days don't break a streak; more than this many days without training does. */
export const STREAK_MAX_GAP_DAYS = 2;

/**
 * Days since the current run of training started, counting rest days in between.
 * The run ends when more than STREAK_MAX_GAP_DAYS pass without a workout.
 */
export function streakDays(completions: Completion[], now = new Date()): number {
  const days = [...new Set(completions.map((c) => startOfDay(new Date(c.completedAt))))].sort((a, b) => b - a);
  if (!days.length) return 0;
  const today = startOfDay(now);
  // Today isn't over, so it doesn't count as a missed day yet.
  if ((today - days[0]) / DAY_MS > STREAK_MAX_GAP_DAYS + 1) return 0;
  let start = days[0];
  for (const day of days.slice(1)) {
    if ((start - day) / DAY_MS > STREAK_MAX_GAP_DAYS + 1) break;
    start = day;
  }
  return Math.round((today - start) / DAY_MS) + 1;
}

/** The week holding the next workout of a program, as weekday dots. */
export function thisWeek(progress: ProgramProgress, completed: Set<string>): ThisWeek | undefined {
  if (!progress.next) return undefined;
  const { program } = progress;
  const { week } = progress.next;
  const schedule = SCHEDULE[program.daysPerWeek] ?? SCHEDULE[4];
  const nextId = progress.next.day.id;
  const dots: WeekDot[] = WEEKDAYS.map((label) => ({ label, state: 'rest' }));
  week.days.forEach((day, i) => {
    const slot = schedule[i];
    if (slot === undefined) return;
    dots[slot].state = completed.has(day.id) ? 'done' : day.id === nextId ? 'today' : 'pending';
  });
  return { program, week, done: week.days.filter((d) => completed.has(d.id)).length, total: week.days.length, dots };
}

/** "18 h 20 min" / "32 min" */
export function formatDuration(minutes: number): { hours: number; minutes: number } {
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
}
