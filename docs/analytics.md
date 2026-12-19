# Product analytics (PostHog)

Code: `lib/analytics.ts` (event catalog + `track()`), `lib/useAnalyticsIdentity.ts` (identify/reset).

## Setup

| | |
|---|---|
| Host | EU cloud, `https://eu.i.posthog.com` |
| Key | `EXPO_PUBLIC_POSTHOG_KEY` (EAS env, **production** environment) |
| On when | key present **and** not `__DEV__`. Set `EXPO_PUBLIC_ANALYTICS_DEBUG=1` to send from a dev build (logs to Metro too). |
| Identity | `identify(<Supabase user id>)`, the same id RevenueCat's `logIn` uses. No email or name is sent. |
| Reset | On Supabase `SIGNED_OUT` (logout and account deletion both sign out). |
| Off in v1 | session replay, touch/screen autocapture (no `PostHogProvider`), GeoIP, feature-flag preload |
| On | app lifecycle events (`Application Installed / Updated / Opened / Backgrounded`) for retention |
| Language | Every event carries `$app_language` (`es` / `en`), the UI language from i18next, kept in sync by `lib/useAnalyticsLanguage.ts`. Break any insight down by it. |
| Units | Every event carries `units` (`metric` / `imperial`), the load units the app shows (regional default or the choice in Ajustes), kept in sync by `lib/useAnalyticsUnits.ts` and re-registered after `reset()`. |
| Person profiles | `identified_only`: anonymous users before signup don't create persons |

PostHog loads `expo-localization` as an optional `require` inside try/catch. We don't install it because it fails to compile on the Xcode 26 EAS image, so events carry no `$locale`. Everything else works without it.

### Conventions

- Event names are kebab-case (`purchase-completed`).
- Property keys are snake_case (`program_id`) so they're easy to type in PostHog filters and HogQL.
- Add an event in one place: the `AnalyticsEvents` interface. `track()` won't compile with a wrong name or prop.
- Never put the email, name or a raw error message in props. Use `errorCode()`.
- Screen edits stay one-line `track()` calls. Wrap purchase and restore flows in `trackPurchase()` / `trackRestore()`.

## Event catalog

### Onboarding (`app/index.tsx`)

| Event | Props | When |
|---|---|---|
| `onboarding-slide-viewed` | `index` (0–3), `slide` (`trainings` / `courses` / `physical` / `auth`) | Each pager page shown, including the first |
| `auth-started` | `method` (`signup` / `login`) | Submit passes local validation |
| `auth-succeeded` | `method`, `needs_email_confirmation` | Supabase accepted. `true` means signup is waiting on the email link. |
| `auth-failed` | `method`, `error_code` | Supabase error code, e.g. `invalid_credentials`, `user_already_exists` |

### Paywall (`app/modal.tsx`, `components/UnlockSheet.tsx`, `app/subscription.tsx`)

| Event | Props | When |
|---|---|---|
| `paywall-viewed` | `source`, `program_id?` | Plans modal opened, or the program unlock sheet shown |
| `paywall-plan-selected` | `plan` (`monthly` / `quarterly` / `annual`), `source` | Plan card tapped |
| `purchase-started` | `product` (`subscription` / `program`), `line` (`vert`), `plan?`, `program_id?`, `source`, `mock` | CTA tapped |
| `purchase-completed` | same | Store returned success |
| `purchase-cancelled` | same | User closed Apple's sheet |
| `purchase-failed` | same + `error_code` | Store / RevenueCat error |
| `purchase-restored` | `success`, `source` | "Restaurar compra" on the paywall or the Suscripción screen |

`source` values: `explore-banner`, `profile-upsell`, `program-upsell`, `program-unlock`, `subscription-change-plan` (or `unknown`).
`mock: true` means RevenueCat wasn't configured and the demo purchase ran. **Filter `mock = false` in every revenue insight.**

### Program (`app/program/[id].tsx`, `app/day/[id].tsx`, `app/workout/[dayId].tsx`)

Ids come from the Supabase catalog: `program_id` and `exercise_id` are slugs (`painkillers`), and `day_id` is the `program_days` UUID. To read a day in a dashboard, break down by `program_id` + `week` / `day_number`, not `day_id`.

| Event | Props |
|---|---|
| `program-viewed` | `program_id`, `has_access`, `completed_days`, `total_days` |
| `day-opened` | `program_id`, `day_id`, `week`, `day_number`, `completed` |
| `workout-started` | `program_id`, `day_id`, `start_exercise`, `exercises` |
| `exercise-completed` | `program_id`, `day_id`, `exercise_id`, `exercise_index`, `sets` (fires when the last set of an exercise is marked) |
| `workout-completed` | `program_id`, `day_id`, `duration_seconds`, `sets`, `repeat` (day was already done) |

### Settings (`services/auth.service.ts`, `app/settings.tsx`)

| Event | When |
|---|---|
| `language-changed` | User picks Español / English in Ajustes. Props: `language`, `previous`. Not sent when the saved choice is restored at launch. |
| `units-changed` | User picks kg · cm / lb · in in Ajustes. Props: `units`, `previous`. Not sent for the regional default or a restored choice. |
| `logout` | Before `signOut`, so it's attributed to the user |
| `account-deleted` | After `delete_my_account` succeeds, before the local sign-out |

## Funnels to create in PostHog

Use a 7-day conversion window unless noted. Add a `mock = false` filter on purchase steps.

1. **Activation**: `onboarding-slide-viewed` (index = 0) → `onboarding-slide-viewed` (slide = auth) → `auth-started` → `auth-succeeded` → `workout-started` → `workout-completed`. Shows where new installs drop before their first workout.
2. **Signup quality**: `auth-started` → `auth-succeeded`, broken down by `method`. Pair it with a trend of `auth-failed` by `error_code`.
3. **Paywall conversion**: `paywall-viewed` → `paywall-plan-selected` → `purchase-started` → `purchase-completed`, broken down by `source`. Use a 1-hour window.
   - Only `explore-banner`, `profile-upsell` and `subscription-change-plan` open the 3-plan modal. Since a11a6ed, `program-upsell` and the unlock sheet's "full access" option subscribe monthly in one tap (`lib/useMonthlySubscription.ts`): no `paywall-plan-selected`, and `program-upsell` has no `paywall-viewed` either. For those, use **3b. In-program upsell**: `program-viewed` (has_access = false) → `purchase-started` → `purchase-completed`, filtered to source `program-upsell` / `program-unlock`.
4. **Purchase health**: `purchase-started` → `purchase-completed`. Track `purchase-cancelled` and `purchase-failed` (by `error_code`) as trends next to it.
5. **Free day → paid**: `program-viewed` (has_access = false) → `workout-completed` → `paywall-viewed` → `purchase-completed`, broken down by `program_id`. Shows whether the free Día 1 sells the program.
6. **Workout completion**: `day-opened` → `workout-started` → `workout-completed`, broken down by `program_id`. Use a 1-day window.

## Dashboards

**DBALL · Launch** (check daily the first weeks)
- New users (unique `auth-succeeded`, method = signup), per day
- DAU / WAU (`Application Opened`), and the stickiness ratio
- Funnels 1 and 3 above
- `purchase-completed` count by `product` and `plan` (mock = false)
- `auth-failed` and `purchase-failed` by `error_code` (bug radar)

**DBALL · Training**
- `workout-completed` per day, and per user per week (habit)
- Median `duration_seconds` by `program_id`
- Funnel 6, plus drop-off by `exercise_index` (`exercise-completed` count by `exercise_index`)
- Retention: first `workout-completed` → returning `workout-completed`, weekly, 8 weeks
- Top programs: `program-viewed` vs `workout-started` by `program_id`

**DBALL · Revenue** (pair with RevenueCat's own charts)
- Funnel 3 by `source`
- Plan mix: `paywall-plan-selected` vs `purchase-completed` by `plan`
- One-time program purchases vs subscriptions

## PostHog project settings

- Project region **EU**. Under Project → General, turn on "Discard client IP data".
- Session replay: leave off for v1, which also keeps the App Store privacy answers as they are.
- **RevenueCat → PostHog integration** (RevenueCat dashboard → Integrations → PostHog, EU host): sends renewals, cancellations and refunds server-side under the same app user id. The client only sees the first purchase.
- **Account deletion:** PostHog person data isn't deleted from the app; the client only resets the id. For GDPR erasure, delete the person in PostHog (Persons → search by distinct id → Delete person and events), or later add it to the `delete_my_account` flow through an edge function with a personal API key. Never put that key in the app.
