// Product analytics (PostHog, EU cloud). See docs/analytics.md for the funnels.
//
// Everything goes through `track()` with an event from `AnalyticsEvents`, so event
// names and props are checked by TypeScript. Event names are kebab-case; property
// keys are snake_case so they stay easy to query in PostHog (HogQL / filters).
//
// Analytics is OFF (every call is a no-op, nothing is sent) when:
//   * EXPO_PUBLIC_POSTHOG_KEY is missing, or
//   * running in __DEV__ (simulator, Expo Go, jest),
// unless EXPO_PUBLIC_ANALYTICS_DEBUG=1, which turns it on in __DEV__ too (still needs the key).
//
// v1 choices: no session replay, no autocapture (we never mount PostHogProvider, so
// no touch / screen autocapture), person profiles only for signed-in users, no
// GeoIP. Users are identified by their Supabase user id, the same id RevenueCat's
// logIn uses, and reset when Supabase signs out (logout or account deletion).
import PostHog from 'posthog-react-native';
import type { PlanId } from './plans';
import type { ProductLine } from './entitlements';

export const POSTHOG_HOST = 'https://eu.i.posthog.com';

type AuthMethod = 'signup' | 'login';
export type PaywallSource =
  | 'explore-banner'
  | 'profile-upsell'
  | 'program-upsell'
  | 'program-unlock'
  | 'subscription-change-plan';

interface PurchaseProps {
  /** 'subscription' for a plan, 'program' for the one-time program purchase. */
  product: 'subscription' | 'program';
  line: ProductLine;
  plan?: PlanId;
  program_id?: string;
  source?: PaywallSource | 'unknown';
  /** True when RevenueCat isn't configured and the purchase is the demo mock. */
  mock: boolean;
}

/** The event catalog: every event the app sends and its properties. */
export interface AnalyticsEvents {
  // onboarding
  'onboarding-slide-viewed': { index: number; slide: string };
  'auth-started': { method: AuthMethod };
  'auth-succeeded': { method: AuthMethod; needs_email_confirmation: boolean };
  'auth-failed': { method: AuthMethod; error_code: string };

  // paywall
  'paywall-viewed': { source: PaywallSource | 'unknown'; program_id?: string };
  'paywall-plan-selected': { plan: PlanId; source: PaywallSource | 'unknown' };
  'purchase-started': PurchaseProps;
  'purchase-completed': PurchaseProps;
  'purchase-cancelled': PurchaseProps;
  'purchase-failed': PurchaseProps & { error_code: string };
  'purchase-restored': { success: boolean; source: PaywallSource | 'subscription-screen' | 'unknown' };

  // program
  'program-viewed': { program_id: string; has_access: boolean; completed_days: number; total_days: number };
  'day-opened': { program_id: string; day_id: string; week: number; day_number: number; completed: boolean };
  'workout-started': { program_id: string; day_id: string; start_exercise: number; exercises: number };
  'exercise-completed': { program_id: string; day_id: string; exercise_id: string; exercise_index: number; sets: number };
  'workout-completed': { program_id: string; day_id: string; duration_seconds: number; sets: number; repeat: boolean };

  // settings
  /** Only when the user picks a language in Ajustes (not when the saved choice is restored at launch). */
  'language-changed': { language: 'es' | 'en'; previous: 'es' | 'en' };
  /** Only when the user picks units in Ajustes (not the regional default or a restored choice). */
  'units-changed': { units: 'metric' | 'imperial'; previous: 'metric' | 'imperial' };
  'logout': Record<string, never>;
  'account-deleted': Record<string, never>;
}

export type AnalyticsEvent = keyof AnalyticsEvents;

type Env = { key?: string; debug?: string; dev: boolean };

/** Pure so it can be unit tested. */
export const isAnalyticsEnabled = ({ key, debug, dev }: Env) => !!key && (!dev || debug === '1' || debug === 'true');

let client: PostHog | null = null;

function getClient(): PostHog | null {
  if (client) return client;
  const key = process.env.EXPO_PUBLIC_POSTHOG_KEY;
  if (!isAnalyticsEnabled({ key, debug: process.env.EXPO_PUBLIC_ANALYTICS_DEBUG, dev: __DEV__ })) return null;
  client = new PostHog(key!, {
    host: POSTHOG_HOST,
    enableSessionReplay: false,
    captureAppLifecycleEvents: true,
    personProfiles: 'identified_only',
    disableGeoip: true,
    // Flags aren't used in v1; don't fetch them on every launch.
    preloadFeatureFlags: false,
  });
  if (__DEV__) client.debug(true);
  return client;
}

/** Sends one catalog event. No-op when analytics is off; never throws. */
export function track<E extends AnalyticsEvent>(
  event: E,
  ...[props]: AnalyticsEvents[E] extends Record<string, never> ? [] : [AnalyticsEvents[E]]
) {
  try {
    getClient()?.capture(event, props as Parameters<PostHog['capture']>[1]);
  } catch {
    // Analytics must never break the app.
  }
}

/** Ties events to the Supabase user id (same id as RevenueCat's logIn). No email or name is sent. */
export function identify(userId: string) {
  try {
    const ph = getClient();
    if (ph && ph.getDistinctId() !== userId) ph.identify(userId);
  } catch {}
}

/** Sets PostHog's `$app_language` (the UI language, sent with every event; survives reset()). */
export function setAnalyticsLanguage(language: string) {
  try {
    getClient()?.setAppLanguage(language);
  } catch {}
}

let units: string | undefined;

/** Registers `units` (metric / imperial) as a property of every event. */
export function setAnalyticsUnits(value: string) {
  units = value;
  try {
    getClient()?.register({ units: value });
  } catch {}
}

/** New anonymous id for whoever uses the device next. Keeps the device's `units` property. */
export function resetAnalytics() {
  try {
    const ph = getClient();
    ph?.reset();
    if (ph && units) ph.register({ units });
  } catch {}
}

/**
 * Wraps a purchase so the funnel gets started -> completed | cancelled | failed.
 * Re-throws errors, so callers keep their own error handling.
 */
export async function trackPurchase<R extends string>(props: PurchaseProps, purchase: () => Promise<R>): Promise<R> {
  track('purchase-started', props);
  try {
    const result = await purchase();
    track(result === 'cancelled' ? 'purchase-cancelled' : 'purchase-completed', props);
    return result;
  } catch (e) {
    track('purchase-failed', { ...props, error_code: errorCode(e) });
    throw e;
  }
}

/** A short, PII-free code for an error (Supabase / RevenueCat codes; never the message). */
export function errorCode(e: unknown): string {
  if (e && typeof e === 'object') {
    const { code, name } = e as { code?: unknown; name?: unknown };
    if (typeof code === 'string' || typeof code === 'number') return String(code);
    if (typeof name === 'string' && name !== 'Error') return name;
  }
  return 'unknown';
}

/** Wraps "Restaurar compra" so we see how often it's used and whether it works. Re-throws. */
export async function trackRestore(source: AnalyticsEvents['purchase-restored']['source'], restore: () => Promise<void>) {
  try {
    await restore();
    track('purchase-restored', { success: true, source });
  } catch (e) {
    track('purchase-restored', { success: false, source });
    throw e;
  }
}
