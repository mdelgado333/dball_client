// Error tracking (Sentry, EU region). Off in development and whenever
// EXPO_PUBLIC_SENTRY_DSN is empty, so local work never reports anything.
import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';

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
}

/** Ties events to the Supabase user id only (never email). Pass null on logout. */
export function setSentryUser(userId: string | null) {
  Sentry.setUser(userId ? { id: userId } : null);
}

/**
 * Reports an error the app handles itself (it still rethrows / shows a message),
 * tagged with where it happened.
 */
export function captureHandled(error: unknown, area: string, extra?: Record<string, unknown>) {
  Sentry.captureException(error, { tags: { area }, extra });
}

export { Sentry };
