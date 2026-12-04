// Who is signed in, for Perfil / Ajustes. Falls back to the mock account when
// there is no Supabase session (e.g. "Saltar" on onboarding).
import { useEffect, useState } from 'react';
import AuthService from '../services/auth.service';
import { MOCK_ACCOUNT } from './mocks';

export interface Account {
  name: string;
  email: string;
  initials: string;
  memberSince: string;
  /** False when showing the mock account (no Supabase session). */
  signedIn: boolean;
}

const initialsOf = (name: string) =>
  name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

const fallback: Account = {
  name: MOCK_ACCOUNT.name,
  email: MOCK_ACCOUNT.email,
  initials: initialsOf(MOCK_ACCOUNT.name),
  memberSince: MOCK_ACCOUNT.memberSince,
  signedIn: false,
};

export function useAccount(): Account {
  const [account, setAccount] = useState<Account>(fallback);

  useEffect(() => {
    let alive = true;
    (async () => {
      const session = await AuthService.getSession().catch(() => null);
      if (!session) return;
      const profile = await AuthService.getProfile().catch(() => null);
      const email = session.user.email ?? fallback.email;
      const name = profile?.username || email.split('@')[0];
      const created = profile?.created_at ?? session.user.created_at;
      if (alive)
        setAccount({
          name,
          email,
          initials: initialsOf(name),
          memberSince: new Date(created).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }),
          signedIn: true,
        });
    })();
    return () => {
      alive = false;
    };
  }, []);

  return account;
}
