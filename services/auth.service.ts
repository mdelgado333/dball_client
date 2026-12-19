import { supabase } from '../lib/supabase';
import { AUTH_CALLBACK_PATH, RESET_PASSWORD_PATH, authRedirectUrl, sessionFromAuthUrl } from '../lib/authLinks';
import type { Profile } from '../lib/types';
import { track } from '../lib/analytics';
import { captureHandled, setSentryUser } from '../lib/sentry';

interface Credentials {
  email: string;
  password: string;
}

class AuthService {
  // Returns the session, or null when the project requires email confirmation
  // (the user must click the link before they can sign in).
  register = async ({ email, password }: Credentials) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      // The confirmation link opens the app (app/auth/callback.tsx) instead of the Site URL.
      options: { emailRedirectTo: authRedirectUrl(AUTH_CALLBACK_PATH) },
    });
    if (error) throw captureHandled(error, 'auth.register');
    if (data.session) setSentryUser(data.session.user.id);
    return data.session;
  };

  login = async ({ email, password }: Credentials) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw captureHandled(error, 'auth.login');
    setSentryUser(data.session.user.id);
    return data.session;
  };

  /** Emails a reset link that opens app/reset-password.tsx. Supabase answers OK for unknown emails too. */
  requestPasswordReset = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: authRedirectUrl(RESET_PASSWORD_PATH),
    });
    if (error) throw captureHandled(error, 'auth.password-reset-request');
  };

  /** Sets a new password for the signed-in user (the reset link signs them in first). */
  updatePassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw captureHandled(error, 'auth.password-update');
  };

  /** Signs in with the tokens of an auth email link (see lib/authLinks.ts). Null when the URL has none. */
  signInFromLink = async (url: string | null | undefined) => {
    const session = await sessionFromAuthUrl(url);
    if (session) setSentryUser(session.user.id);
    return session;
  };

  logout = async () => {
    // Before signOut: the SIGNED_OUT listener resets the PostHog identity.
    track('logout');
    const { error } = await supabase.auth.signOut();
    if (error) throw captureHandled(error, 'auth.logout');
    setSentryUser(null);
  };

  /** Deletes the signed-in user and their data (see migration 0004), then signs out locally. */
  deleteAccount = async () => {
    const { error } = await supabase.rpc('delete_my_account');
    if (error) throw captureHandled(error, 'auth.delete-account');
    track('account-deleted');
    setSentryUser(null);
    await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
  };

  getSession = async () => {
    const { data } = await supabase.auth.getSession();
    return data.session;
  };

  getProfile = async (): Promise<Profile | null> => {
    const session = await this.getSession();
    if (!session) return null;
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .maybeSingle();
    if (error) throw captureHandled(error, 'auth.get-profile');
    return data;
  };
}

export default new AuthService();
