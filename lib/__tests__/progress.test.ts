import { PROGRAMS, allDays, findProgram } from '../__fixtures__/catalog';
import {
  activePrograms,
  finishedPrograms,
  formatDuration,
  programProgress,
  streakDays,
  thisWeek,
  totals,
} from '../progress';
import type { Completion } from '../../services/progress.service';

const painkillers = findProgram('painkillers')!;
const days = allDays(painkillers);
const ids = (n: number) => new Set(days.slice(0, n).map((d) => d.id));
const done = (dayIds: string[], at = '2026-12-01T18:00:00Z'): Completion[] => dayIds.map((dayId) => ({ dayId, completedAt: at }));

describe('programProgress', () => {
  it('starts at the first day with nothing done', () => {
    const p = programProgress(painkillers, new Set());
    expect(p.done).toBe(0);
    expect(p.total).toBe(days.length);
    expect(p.fraction).toBe(0);
    expect(p.next?.day.id).toBe(days[0].id);
    expect(p.next?.month.number).toBe(1);
    expect(p.next?.week.number).toBe(1);
  });

  it('points next at the first day not completed', () => {
    const p = programProgress(painkillers, ids(5));
    expect(p.done).toBe(5);
    expect(p.fraction).toBeCloseTo(5 / days.length);
    expect(p.next?.day.id).toBe(days[5].id);
  });

  it('skips over gaps: next is the earliest unfinished day, not the one after the last done', () => {
    const completed = new Set([days[0].id, days[2].id]);
    expect(programProgress(painkillers, completed).next?.day.id).toBe(days[1].id);
  });

  it('has no next day once the program is finished', () => {
    const p = programProgress(painkillers, ids(days.length));
    expect(p.fraction).toBe(1);
    expect(p.next).toBeUndefined();
  });

  it('ignores completed ids from other programs', () => {
    const other = allDays(PROGRAMS.find((p) => p.id !== 'painkillers')!);
    expect(programProgress(painkillers, new Set([other[0].id])).done).toBe(0);
  });
});

describe('activePrograms', () => {
  it('is empty with no progress', () => {
    expect(activePrograms(PROGRAMS, new Set())).toEqual([]);
  });

  it('lists only started programs, most advanced first', () => {
    const kneeProof = allDays(findProgram('knee-proof')!); // shortest program, so a higher fraction
    const completed = new Set([days[0].id, kneeProof[0].id, kneeProof[1].id]);
    const active = activePrograms(PROGRAMS, completed);
    expect(active.map((p) => p.program.id)).toEqual(['knee-proof', 'painkillers']);
  });
});

describe('totals', () => {
  it('is zero with no workouts and avoids dividing by zero', () => {
    expect(totals(PROGRAMS, [])).toEqual({ workouts: 0, minutes: 0, average: 0 });
  });

  it('sums minutes and rounds the average', () => {
    const first3 = days.slice(0, 3);
    const minutes = first3.reduce((s, d) => s + d.minutes, 0);
    expect(totals(PROGRAMS, done(first3.map((d) => d.id)))).toEqual({ workouts: 3, minutes, average: Math.round(minutes / 3) });
  });

  it('prefers the time actually spent over the planned length', () => {
    const [c] = done([days[0].id]);
    expect(totals(PROGRAMS, [{ ...c, durationSeconds: 30 * 60 }]).minutes).toBe(30);
  });

  it('ignores days that are no longer in the catalog', () => {
    expect(totals(PROGRAMS, done(['removed-day'])).workouts).toBe(0);
  });
});

describe('thisWeek', () => {
  it('maps a 4-day week onto L M J V with the next day as today', () => {
    const completed = ids(2);
    const week = thisWeek(programProgress(painkillers, completed), completed)!;
    expect(week.week.number).toBe(1);
    expect(week.done).toBe(2);
    expect(week.dots.map((d) => `${d.label}:${d.state}`)).toEqual([
      'L:done',
      'M:done',
      'X:rest',
      'J:today',
      'V:pending',
      'S:rest',
      'D:rest',
    ]);
  });

  it('is undefined for a finished program', () => {
    const completed = ids(days.length);
    expect(thisWeek(programProgress(painkillers, completed), completed)).toBeUndefined();
  });
});

describe('activePrograms with a finished program', () => {
  it('leaves finished programs out (they show as finished)', () => {
    expect(activePrograms(PROGRAMS, ids(days.length))).toEqual([]);
  });
});

describe('finishedPrograms', () => {
  const kneeProof = allDays(findProgram('knee-proof')!);

  it('is empty until every day of a program is done', () => {
    expect(finishedPrograms(PROGRAMS, done(kneeProof.slice(1).map((d) => d.id)))).toEqual([]);
  });

  it('reports the last day and the calendar days it took', () => {
    const completions = [
      ...done(kneeProof.slice(0, -1).map((d) => d.id), '2026-11-01T10:00:00Z'),
      ...done([kneeProof[kneeProof.length - 1].id], '2026-11-28T10:00:00Z'),
    ];
    const [f] = finishedPrograms(PROGRAMS, completions);
    expect(f.program.id).toBe('knee-proof');
    expect(f.finishedAt.toISOString()).toBe('2026-11-28T10:00:00.000Z');
    expect(f.days).toBe(28);
  });
});

describe('streakDays', () => {
  const now = new Date(2026, 11, 12, 20, 0); // 12 Dec, evening
  const on = (...dates: [number, number][]) =>
    dates.map(([month, day], i) => ({ dayId: `d${i}`, completedAt: new Date(2026, month, day, 18).toISOString() }));

  it('is 0 with no workouts', () => {
    expect(streakDays([], now)).toBe(0);
  });

  it('counts rest days between workouts', () => {
    // Mon 7, Tue 8, Thu 10, Fri 11 (4-day plan) -> 7..12 = 6 days
    expect(streakDays(on([11, 7], [11, 8], [11, 10], [11, 11]), now)).toBe(6);
  });

  it('restarts after more than two days without training', () => {
    expect(streakDays(on([11, 1], [11, 9], [11, 11]), now)).toBe(4);
  });

  it('drops to 0 when the last workout is too long ago', () => {
    expect(streakDays(on([11, 8]), now)).toBe(0);
  });

  it('keeps the streak while today is still open', () => {
    expect(streakDays(on([11, 9]), now)).toBe(4);
  });
});

describe('formatDuration', () => {
  it.each([
    [0, { hours: 0, minutes: 0 }],
    [32, { hours: 0, minutes: 32 }],
    [60, { hours: 1, minutes: 0 }],
    [1100, { hours: 18, minutes: 20 }],
  ])('%i min', (input, expected) => {
    expect(formatDuration(input)).toEqual(expected);
  });
});
