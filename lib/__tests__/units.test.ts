import { convertLoad, defaultUnits } from '../units';

describe('defaultUnits', () => {
  it.each([
    ['en-US', 'imperial'],
    ['es-US', 'imperial'],
    ['en-GB', 'metric'],
    ['es-ES', 'metric'],
    ['es-MX', 'metric'],
    ['en', 'metric'],
  ])('%s -> %s', (locale, units) => expect(defaultUnits(locale)).toBe(units));
});

describe('convertLoad', () => {
  it('leaves loads alone in metric', () => {
    expect(convertLoad('Cajón de 40 cm', 'metric')).toBe('Cajón de 40 cm');
  });

  it('converts box heights and weights to imperial', () => {
    expect(convertLoad('Cajón de 40 cm', 'imperial')).toBe('Cajón de 16 in');
    expect(convertLoad('20 cm box', 'imperial', 'en-US')).toBe('8 in box');
    expect(convertLoad('30 cm box', 'imperial', 'en-US')).toBe('12 in box');
    expect(convertLoad('5 cm box', 'imperial', 'en-US')).toBe('2 in box');
    expect(convertLoad('20 kg', 'imperial', 'en-US')).toBe('44 lb');
    expect(convertLoad('2,5 kg', 'imperial')).toBe('6 lb');
  });

  it('keeps percentages, RPE and progressions as written', () => {
    for (const text of ['70% of your max squat', 'RPE 8', 'Progression: on your toes', ''])
      expect(convertLoad(text, 'imperial')).toBe(text);
  });
});
