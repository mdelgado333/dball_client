// Deep links from Supabase auth emails (sign-up confirmation, password reset).
//
// Supabase verifies the token on its side, then redirects to the URL we passed
// as emailRedirectTo / redirectTo with the session in the fragment:
//   dball://auth/callback#access_token=…&refresh_token=…&type=signup
//   dball://reset-password#access_token=…&refresh_token=…&type=recovery
// or, when the link is expired or already used:
//   dball://reset-password#error=access_denied&error_code=otp_expired&error_description=…
// Both redirect URLs must be in Supabase → Authentication → URL Configuration.
import { useEffect, useState } from 'react';
import * as Linking from 'expo-linking';
import { supabase } from './supabase';

export const AUTH_CALLBACK_PATH = 'auth/callback';
export const RESET_PASSWORD_PATH = 'reset-password';

/** dball://auth/callback in store builds (exp://…/--/auth/callback in Expo Go). */
export const authRedirectUrl = (path: string) => Linking.createURL(path);

export type AuthLink =
  | { kind: 'session'; accessToken: string; refreshToken: string; type?: string }
  | { kind: 'error'; code?: string; description?: string }
  | { kind: 'none' };

/** Reads the auth params from both the fragment and the query string. */
export function parseAuthUrl(url: string | null | undefined): AuthLink {
  if (!url) return { kind: 'none' };
  const params = new Map<string, string>();
  const [beforeHash, hash = ''] = url.split('#');
  const query = beforeHash!.includes('?') ? beforeHash!.slice(beforeHash!.indexOf('?') + 1) : '';
  for (const part of [query, hash]) {
    for (const pair of part.split('&')) {
      if (!pair) continue;
      const [k, v = ''] = pair.split('=');
      try {
        params.set(decodeURIComponent(k!), decodeURIComponent(v.replace(/\+/g, ' ')));
      } catch {
        params.set(k!, v);
      }
    }
  }

  const error = params.get('error_code') ?? params.get('error');
  if (error) return { kind: 'error', code: error, description: params.get('error_description') };

  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (accessToken && refreshToken) return { kind: 'session', accessToken, refreshToken, type: params.get('type') };

  return { kind: 'none' };
}

/** Signs in with the tokens from an auth link. Throws on an error link or a rejected token. */
export async function sessionFromAuthUrl(url: string | null | undefined) {
  const link = parseAuthUrl(url);
  if (link.kind === 'error') throw new Error(link.code ?? 'auth-link-error');
  if (link.kind === 'none') return null;
  const { data, error } = await supabase.auth.setSession({
    access_token: link.accessToken,
    refresh_token: link.refreshToken,
  });
  if (error) throw error;
  return data.session;
}

// ---- Capture ------------------------------------------------------------------
// The router navigates to the screen before it mounts, so a link that arrives
// while the app is running would be gone by the time a screen subscribes. The
// root layout starts this listener once, at import time, and screens read the
// latest auth link from here.

let latestAuthUrl: string | null = null;
let initialResolved = false;
let started = false;
const subscribers = new Set<() => void>();

const notify = () => subscribers.forEach((fn) => fn());
const record = (url: string | null) => {
  if (url && parseAuthUrl(url).kind !== 'none') latestAuthUrl = url;
};

export function listenForAuthLinks() {
  if (started) return;
  started = true;
  Linking.getInitialURL()
    .then(record)
    .catch(() => {})
    .finally(() => {
      initialResolved = true;
      notify();
    });
  Linking.addEventListener('url', ({ url }) => {
    record(url);
    notify();
  });
}

/** The auth link that opened the app, once known. `ready` is false until the launch URL resolves. */
export function useAuthLinkUrl() {
  const [, rerender] = useState(0);
  useEffect(() => {
    const fn = () => rerender((n) => n + 1);
    subscribers.add(fn);
    return () => {
      subscribers.delete(fn);
    };
  }, []);
  return { url: latestAuthUrl, ready: initialResolved };
}

/** Forget the stored link once its tokens have been used (they are single-use). */
export const consumeAuthLink = () => {
  latestAuthUrl = null;
};
