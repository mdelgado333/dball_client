import { errorCode, isAnalyticsEnabled, track, trackPurchase } from '../analytics';

describe('isAnalyticsEnabled', () => {
  it('is off without a key', () => {
    expect(isAnalyticsEnabled({ dev: false })).toBe(false);
    expect(isAnalyticsEnabled({ key: '', dev: false, debug: '1' })).toBe(false);
  });
  it('is on in release builds with a key', () => {
    expect(isAnalyticsEnabled({ key: 'phc_x', dev: false })).toBe(true);
  });
  it('is off in __DEV__ unless the debug flag is set', () => {
    expect(isAnalyticsEnabled({ key: 'phc_x', dev: true })).toBe(false);
    expect(isAnalyticsEnabled({ key: 'phc_x', dev: true, debug: '1' })).toBe(true);
    expect(isAnalyticsEnabled({ key: 'phc_x', dev: true, debug: 'true' })).toBe(true);
  });
});

describe('errorCode', () => {
  it('prefers code, then a specific name, never the message', () => {
    expect(errorCode({ code: 'invalid_credentials', message: 'a@b.c is wrong' })).toBe('invalid_credentials');
    expect(errorCode({ code: 7 })).toBe('7');
    expect(errorCode(new TypeError('x'))).toBe('TypeError');
    expect(errorCode(new Error('secret'))).toBe('unknown');
    expect(errorCode(undefined)).toBe('unknown');
  });
});

describe('when disabled (jest runs as __DEV__ without a key)', () => {
  const props = { product: 'subscription' as const, line: 'vert' as const, plan: 'monthly' as const, mock: true };

  it('track is a silent no-op', () => {
    expect(() => track('logout')).not.toThrow();
  });
  it('trackPurchase passes results and errors through', async () => {
    await expect(trackPurchase(props, async () => 'cancelled' as const)).resolves.toBe('cancelled');
    await expect(trackPurchase(props, async () => { throw new Error('boom'); })).rejects.toThrow('boom');
  });
});

describe('setAnalyticsLanguage', () => {
  it('is a silent no-op when analytics is off', () => {
    const { setAnalyticsLanguage } = require('../analytics');
    expect(() => setAnalyticsLanguage('en')).not.toThrow();
  });
});

describe('setAnalyticsUnits', () => {
  it('is a silent no-op when analytics is off, and reset still works', () => {
    const { setAnalyticsUnits, resetAnalytics } = require('../analytics');
    expect(() => setAnalyticsUnits('imperial')).not.toThrow();
    expect(() => resetAnalytics()).not.toThrow();
  });
});
