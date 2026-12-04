import { formatClock, parseClock } from '../workout';

describe('formatClock', () => {
  it.each([
    [0, '0:00'],
    [5, '0:05'],
    [60, '1:00'],
    [90, '1:30'],
    [754, '12:34'],
    [59.6, '1:00'], // rounds to whole seconds
    [-3, '0:00'], // never negative
  ])('%d s -> %s', (seconds, clock) => {
    expect(formatClock(seconds)).toBe(clock);
  });
});

describe('parseClock', () => {
  it.each([
    ['0:45', 45],
    ['2:30', 150],
    ['12:00', 720],
    ['3', 180], // minutes only
  ])('%s -> %d s', (clock, seconds) => {
    expect(parseClock(clock)).toBe(seconds);
  });

  it('round-trips with formatClock', () => {
    for (const s of [0, 7, 65, 599, 3600]) expect(parseClock(formatClock(s))).toBe(s);
  });
});
