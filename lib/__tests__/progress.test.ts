import { PROGRAMS, allDays, findProgram } from '../mocks';
import { activePrograms, formatDuration, programProgress, thisWeek, totals } from '../progress';

const painkillers = findProgram('painkillers')!;
const days = allDays(painkillers);
const ids = (n: number) => new Set(days.slice(0, n).map((d) => d.id));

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
    expect(activePrograms(new Set())).toEqual([]);
  });

  it('lists only started programs, most advanced first', () => {
    const kneeProof = allDays(findProgram('knee-proof')!); // shortest program, so a higher fraction
    const completed = new Set([days[0].id, kneeProof[0].id, kneeProof[1].id]);
    const active = activePrograms(completed);
    expect(active.map((p) => p.program.id)).toEqual(['knee-proof', 'painkillers']);
  });
});

describe('totals', () => {
  it('is zero with no workouts and avoids dividing by zero', () => {
    expect(totals(new Set())).toEqual({ workouts: 0, minutes: 0, average: 0 });
  });

  it('sums minutes and rounds the average', () => {
    const done = days.slice(0, 3);
    const minutes = done.reduce((s, d) => s + d.minutes, 0);
    expect(totals(ids(3))).toEqual({ workouts: 3, minutes, average: Math.round(minutes / 3) });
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
