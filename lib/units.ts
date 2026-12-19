// Measurement units for loads: metric (kg, cm) or imperial (lb, in). Loads are free
// text written in metric ("Cajón de 40 cm", "20 kg", "70% of your max squat"), so the
// numbers followed by cm / kg are converted when shown; everything else is kept.
// The choice is saved on the device; by default it follows the phone's region.
import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { deviceLocale } from '../i18n/device';

export type Units = 'metric' | 'imperial';

const UNITS_KEY = 'app-units-v1';
// The only countries that still use imperial day to day.
const IMPERIAL_REGIONS = new Set(['US', 'LR', 'MM']);

export function defaultUnits(locale = deviceLocale()): Units {
  const region = locale.split(/[-_]/)[1]?.toUpperCase();
  return region && IMPERIAL_REGIONS.has(region) ? 'imperial' : 'metric';
}

let current: Units = defaultUnits();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

AsyncStorage.getItem(UNITS_KEY)
  .then((saved) => {
    if ((saved === 'metric' || saved === 'imperial') && saved !== current) {
      current = saved;
      emit();
    }
  })
  .catch(() => {});

export const currentUnits = () => current;

export function setUnits(units: Units) {
  if (units === current) return;
  current = units;
  AsyncStorage.setItem(UNITS_KEY, units).catch(() => {});
  emit();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The current units; re-renders when the user switches them. */
export const useUnits = () => useSyncExternalStore(subscribe, currentUnits, currentUnits);

const CM_PER_IN = 2.54;
const LB_PER_KG = 2.20462;

const parse = (n: string) => Number(n.replace(',', '.'));
/** Whole numbers, or one decimal under 10 ("2.5 lb"). */
const round = (n: number, locale: string) =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: n < 10 ? 1 : 0 }).format(n);

/** "Cajón de 40 cm" -> "Cajón de 16 in", "20 kg" -> "44 lb" in imperial; unchanged in metric. */
export function convertLoad(text: string, units: Units, locale = 'es-ES'): string {
  if (units === 'metric' || !text) return text;
  return text
    .replace(/(\d+(?:[.,]\d+)?)\s*cm\b/g, (_, n) => `${round(parse(n) / CM_PER_IN, locale)} in`)
    .replace(/(\d+(?:[.,]\d+)?)\s*kg\b/g, (_, n) => `${round(parse(n) * LB_PER_KG, locale)} lb`);
}
