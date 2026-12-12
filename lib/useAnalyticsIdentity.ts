// Keeps the PostHog identity in step with Supabase auth, the same way
// context/Purchases.tsx keeps RevenueCat's logIn in step.
//   * signed in (or a stored session restored at launch) -> identify(user id)
//   * SIGNED_OUT (logout, or account deletion, which signs out) -> reset()
// Only SIGNED_OUT resets: a launch with no session must keep the anonymous id,
// or every cold start would look like a new user.
import { useEffect } from 'react';
import { supabase } from './supabase';
import { identify, resetAnalytics } from './analytics';

export function useAnalyticsIdentity() {
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) identify(session.user.id);
      else if (event === 'SIGNED_OUT') resetAnalytics();
    });
    return () => data.subscription.unsubscribe();
  }, []);
}
