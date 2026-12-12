// What the current user can open and what they have completed.
//
// Access comes from RevenueCat (context/Purchases). Without a RevenueCat key the
// purchase buttons only work in development builds, where they flip a local
// switch so every Figma state can be reached on the simulator.
//
// Progress is saved on the device first (so it works offline and before signing
// in) and synced to Supabase's completed_days for the signed-in user. Signing in
// uploads what was done on the device; signing out clears it from the device.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PurchaseResult, usePurchases } from './Purchases';
import { useContent } from './Content';
import { canAccess } from '../lib/entitlements';
import { PlanId } from '../lib/plans';
import { supabase } from '../lib/supabase';
import ProgressService, { Completion } from '../services/progress.service';

const PROGRESS_KEY = 'completed-days-v1';

class PurchasesUnavailableError extends Error {
  constructor() {
    super('Purchases are not configured in this build (missing EXPO_PUBLIC_REVENUECAT_IOS_KEY)');
  }
}

interface Session {
  /** Real entitlement when RevenueCat is configured, otherwise the dev switch. */
  isSubscriber: boolean;
  /** Development builds only. */
  setSubscriber: (value: boolean) => void;
  /** Subscriber, or bought this program once. */
  hasAccess: (programId: string) => boolean;
  subscribe: (plan: PlanId) => Promise<PurchaseResult>;
  buyProgram: (programId: string) => Promise<PurchaseResult>;
  restore: () => Promise<void>;
  completed: Set<string>;
  completions: Completion[];
  completeDay: (dayId: string, durationSeconds?: number) => void;
  /** Development builds only. */
  resetProgress: () => void;
}

const Ctx = createContext<Session | null>(null);

const merge = (a: Completion[], b: Completion[]) => {
  const byDay = new Map<string, Completion>();
  for (const c of [...a, ...b]) {
    const existing = byDay.get(c.dayId);
    if (!existing || c.completedAt < existing.completedAt) byDay.set(c.dayId, c);
  }
  return [...byDay.values()];
};

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const purchases = usePurchases();
  const { findDay, status: contentStatus } = useContent();
  const [devSubscriber, setDevSubscriber] = useState(false);
  const [devOwned, setDevOwned] = useState<Set<string>>(new Set());
  const [completions, setCompletions] = useState<Completion[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const loaded = useRef(false);

  // ---- progress: device copy ----

  useEffect(() => {
    AsyncStorage.getItem(PROGRESS_KEY)
      .then((raw) => {
        if (raw) setCompletions((current) => merge(current, JSON.parse(raw) as Completion[]));
      })
      .catch(() => {})
      .finally(() => (loaded.current = true));
  }, []);

  useEffect(() => {
    if (loaded.current) AsyncStorage.setItem(PROGRESS_KEY, JSON.stringify(completions)).catch(() => {});
  }, [completions]);

  // ---- progress: account copy ----

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setUserId(session?.user.id ?? null);
      if (event === 'SIGNED_OUT') {
        setCompletions([]);
        AsyncStorage.removeItem(PROGRESS_KEY).catch(() => {});
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const completionsRef = useRef(completions);
  completionsRef.current = completions;

  // On sign-in (and once content is known): upload device progress, then take the account's.
  useEffect(() => {
    if (!userId || contentStatus !== 'ready') return;
    let alive = true;
    (async () => {
      try {
        // Skip days a content re-import removed; their ids no longer exist.
        await ProgressService.save(completionsRef.current.filter((c) => findDay(c.dayId)));
        const remote = await ProgressService.list();
        if (alive) setCompletions((current) => merge(current, remote));
      } catch {
        // Offline: the device copy stays and the next sign-in or completion retries.
      }
    })();
    return () => {
      alive = false;
    };
  }, [userId, contentStatus, findDay]);

  const completeDay = useCallback(
    (dayId: string, durationSeconds?: number) => {
      const completion: Completion = { dayId, completedAt: new Date().toISOString(), durationSeconds };
      setCompletions((current) => merge(current, [completion]));
      if (userId) ProgressService.save([completion]).catch(() => {});
    },
    [userId]
  );

  // ---- value ----

  const value = useMemo<Session>(() => {
    const real = purchases.configured;
    const isSubscriber = real ? purchases.isSubscriber : devSubscriber;
    const owned = real ? purchases.ownedPrograms : devOwned;
    const devOnly = () => {
      if (!__DEV__) throw new PurchasesUnavailableError();
    };
    return {
      isSubscriber,
      setSubscriber: (v) => {
        if (__DEV__) setDevSubscriber(v);
      },
      hasAccess: (id) => canAccess({ isSubscriber, ownedPrograms: owned }, id),
      subscribe: async (plan) => {
        if (real) return purchases.purchasePlan(plan);
        devOnly();
        setDevSubscriber(true);
        return 'purchased';
      },
      buyProgram: async (id) => {
        if (real) return purchases.purchaseProgram(id);
        devOnly();
        setDevOwned((prev) => new Set(prev).add(id));
        return 'purchased';
      },
      restore: async () => {
        if (real) await purchases.restore();
      },
      completed: new Set(completions.map((c) => c.dayId)),
      completions,
      completeDay,
      resetProgress: () => {
        if (!__DEV__) return;
        setCompletions([]);
        ProgressService.clear().catch(() => {});
      },
    };
  }, [purchases, devSubscriber, devOwned, completions, completeDay]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}
