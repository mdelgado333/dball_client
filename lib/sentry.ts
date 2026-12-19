// Error tracking (Sentry, EU region). Off in development and whenever
// EXPO_PUBLIC_SENTRY_DSN is empty, so local work never reports anything.
import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';
import { isAuthApiError } from '@supabase/supabase-js';
import { supabase } from './supabase';

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;
export const sentryEnabled = !__DEV__ && !!DSN;

// Matches the release name the native SDK and the EAS source map upload use:
// <bundle id>@<version>+<build number>. The build number is the one EAS
// auto-increments (appVersionSource: remote) and writes into Info.plist.
const version = Constants.expoConfig?.version;
const build = Constants.nativeBuildVersion ?? undefined;
const bundleId = Constants.expoConfig?.ios?.bundleIdentifier;
const release = version && build && bundleId ? `${bundleId}@${version}+${build}` : undefined;

export function initSentry() {
  Sentry.init({
    dsn: DSN,
    enabled: sentryEnabled,
    environment: process.env.EXPO_PUBLIC_APP_ENV ?? 'local',
    release,
    dist: release ? build : undefined,
    tracesSampleRate: 0.2,
    sendDefaultPii: false,
    // No session replay: neither replaysSessionSampleRate nor the replay integration are set.
  });

  // AuthService sets/clears the user on login, logout and account deletion. This
  // covers a session restored at launch and an expired session signing out.
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'INITIAL_SESSION' || event === 'SIGNED_OUT') setSentryUser(session?.user.id ?? null);
  });
}

/** Ties events to the Supabase user id only (never email). Pass null on logout. */
export function setSentryUser(userId: string | null) {
  Sentry.setUser(userId ? { id: userId } : null);
}

// Auth errors caused by what the user typed; the UI already explains them.
const EXPECTED_AUTH_CODES = new Set([
  'invalid_credentials',
  'email_not_confirmed',
  'user_already_exists',
  'email_exists',
  'weak_password',
  'same_password', // reset screen: the new password equals the current one
  'email_address_invalid',
  'validation_failed',
  'over_email_send_rate_limit',
  'over_request_rate_limit',
]);

const message = (e: unknown) =>
  e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : String(e);

/** Being offline or a wrong password is not a bug, so neither is reported. */
function isExpected(error: unknown) {
  if (/network request failed|failed to fetch|network error/i.test(message(error))) return true;
  return isAuthApiError(error) && !!error.code && EXPECTED_AUTH_CODES.has(error.code);
}

/**
 * Reports an error the app handles itself, tagged with where it happened, and
 * returns it so callers can `throw captureHandled(error, 'area')`.
 * Supabase errors are plain objects, so they are wrapped in an Error to get a
 * readable title and stack in Sentry.
 */
export function captureHandled<E>(error: E, area: string): E {
  if (isExpected(error)) return error;
  if (error instanceof Error) {
    Sentry.captureException(error, { tags: { area } });
  } else {
    const { code, details, hint } = (error ?? {}) as { code?: string; details?: string; hint?: string };
    Sentry.captureException(new Error(message(error)), { tags: { area, code }, extra: { details, hint } });
  }
  return error;
}

export { Sentry };
