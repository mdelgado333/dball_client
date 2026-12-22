jest.mock('../supabase', () => ({ supabase: {} }));
import { compareVersions, isBelowMinimum } from '../minVersion';

describe('compareVersions', () => {
  it('compares numerically, part by part', () => {
    expect(compareVersions('1.2.10', '1.2.9')).toBe(1);
    expect(compareVersions('1.0.0', '1.1.0')).toBe(-1);
    expect(compareVersions('2.0', '2.0.0')).toBe(0);
  });

  it('treats garbage as equal, so it never blocks anyone', () => {
    expect(compareVersions('1.0.0', 'beta')).toBe(0);
  });
});

describe('isBelowMinimum', () => {
  it('asks to update only when the build is older than the minimum', () => {
    expect(isBelowMinimum('1.0.0', '1.1.0')).toBe(true);
    expect(isBelowMinimum('1.1.0', '1.1.0')).toBe(false);
    expect(isBelowMinimum('1.2.0', '1.1.0')).toBe(false);
  });

  it('fails open without a minimum', () => {
    expect(isBelowMinimum('1.0.0', null)).toBe(false);
    expect(isBelowMinimum('1.0.0', undefined)).toBe(false);
  });
});
