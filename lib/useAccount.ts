// Who is signed in, for Perfil / Ajustes. Falls back to a guest when there is no
// Supabase session (e.g. "Saltar" on onboarding).
import { useEffect, useState } from 'react';
import AuthService from '../services/auth.service';
import i18n, { getLocale } from '../i18n';

export interface Account {
  name: string;
  email: string;
  initials: string;
  memberSince: string;
  /** False for the guest (no Supabase session). */
  signedIn: boolean;
}

const initialsOf = (name: string) =>
  name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

const guestName = () => i18n.t('profile.guest-name');

const fallback = (): Account => ({
  name: guestName(),
  email: '',
  initials: initialsOf(guestName()),
  memberSince: new Date().toLocaleDateString(getLocale(), { month: 'long', year: 'numeric' }),
  signedIn: false,
});

export function useAccount(): Account {
  const [account, setAccount] = useState<Account>(fallback);

  useEffect(() => {
    let alive = true;
    (async () => {
      const session = await AuthService.getSession().catch(() => null);
      if (!session) return;
      const profile = await AuthService.getProfile().catch(() => null);
      const email = session.user.email ?? '';
      const name = profile?.username || email.split('@')[0];
      const created = profile?.created_at ?? session.user.created_at;
      if (alive)
        setAccount({
          name,
          email,
          initials: initialsOf(name),
          memberSince: new Date(created).toLocaleDateString(getLocale(), { month: 'long', year: 'numeric' }),
          signedIn: true,
        });
    })();
    return () => {
      alive = false;
    };
  }, []);

  return account;
}
