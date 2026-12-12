import { supabase } from '../lib/supabase';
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
    const { data, error } = await supabase.auth.signUp({ email, password });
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
