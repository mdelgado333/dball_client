// Minimum-version gate. Old installs stay around for months, so when a release
// changes what an older build would sell or show wrongly, raise
// app_config.min_ios_version in Supabase and those builds ask to update.
import { useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';
import Constants from 'expo-constants';
import { supabase } from './supabase';

export const APP_STORE_URL = 'itms-apps://apps.apple.com/app/id6843353990';

/** "1.2.10" vs "1.2.9" -> 1. Missing parts count as 0; non-numeric versions compare as equal. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  if ([...pa, ...pb].some(Number.isNaN)) return 0;
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return Math.sign(d);
  }
  return 0;
}

export const isBelowMinimum = (current: string, minimum: string | null | undefined) =>
  !!minimum && compareVersions(current, minimum) < 0;

/** True when this build is older than app_config.min_ios_version. Fails open: no network, no gate. */
export function useUpdateRequired(current = Constants.expoConfig?.version ?? '0.0.0') {
  const [required, setRequired] = useState(false);
  useEffect(() => {
    const check = () =>
      supabase
        .from('app_config')
        .select('min_ios_version')
        .maybeSingle()
        .then(({ data }) => setRequired(isBelowMinimum(current, data?.min_ios_version)))
        .then(undefined, () => {});
    check();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, [current]);
  return required;
}

export const openAppStore = () => Linking.openURL(APP_STORE_URL).catch(() => {});
