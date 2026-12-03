// Derived progress for Perfil, computed from the completed day ids in the mock
// session. When progress moves to Supabase this becomes a query; the shapes stay.
import { MockDay, MockMonth, MockProgram, MockWeek, PROGRAMS, allDays } from './mocks';

export interface ProgramProgress {
  program: MockProgram;
  done: number;
  total: number;
  fraction: number;
  /** First day not done, with its month/week; undefined once the program is finished. */
  next?: { day: MockDay; week: MockWeek; month: MockMonth };
}

export interface WeekDot {
  label: string; // L M X J V S D
  state: 'done' | 'today' | 'rest' | 'pending';
}

export interface ThisWeek {
  program: MockProgram;
  week: MockWeek;
  done: number;
  total: number;
  dots: WeekDot[];
}

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

// Which weekday each program day falls on, by training days per week.
const SCHEDULE: Record<number, number[]> = {
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 3, 4],
};

export function programProgress(program: MockProgram, completed: Set<string>): ProgramProgress {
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

/** Programs with at least one completed day, most advanced first. */
export function activePrograms(completed: Set<string>): ProgramProgress[] {
  return PROGRAMS.map((p) => programProgress(p, completed))
    .filter((p) => p.done > 0)
    .sort((a, b) => b.fraction - a.fraction);
}

export function totals(completed: Set<string>) {
  const days = PROGRAMS.flatMap(allDays).filter((d) => completed.has(d.id));
  const minutes = days.reduce((sum, d) => sum + d.minutes, 0);
  return { workouts: days.length, minutes, average: days.length ? Math.round(minutes / days.length) : 0 };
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
