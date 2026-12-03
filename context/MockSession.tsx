// Mock user state so every Figma state can be reached on the simulator:
//   * free user                 -> Programa "usuario gratis"
//   * free user, Día 1 finished -> Programa "gratis, Día 1 completado"
//   * subscriber                -> Programa "suscriptor (Mes 2 en curso)"
// Toggle the subscription from Ajustes (dev builds). Replace with real auth/purchases later.

import React, { createContext, useContext, useMemo, useState } from 'react';
import { PROGRAMS, allDays } from '../lib/mocks';

interface MockSession {
  isSubscriber: boolean;
  setSubscriber: (value: boolean) => void;
  completed: Set<string>;
  completeDay: (dayId: string) => void;
  resetProgress: () => void;
}

const Ctx = createContext<MockSession | null>(null);

// Subscriber demo progress: Painkillers through Semana 6, Día 2 (matches the Figma frame).
function subscriberProgress(): Set<string> {
  const painkillers = PROGRAMS.find((p) => p.id === 'painkillers')!;
  const done = allDays(painkillers).filter((d) => {
    const [, week, day] = d.id.match(/-w(\d+)-d(\d+)$/)!.map(Number);
    return week < 6 || (week === 6 && day <= 2);
  });
  return new Set(done.map((d) => d.id));
}

export function MockSessionProvider({ children }: { children: React.ReactNode }) {
  const [isSubscriber, setIsSubscriber] = useState(false);
  const [completed, setCompleted] = useState<Set<string>>(new Set());

  const value = useMemo<MockSession>(
    () => ({
      isSubscriber,
      setSubscriber: (v) => {
        setIsSubscriber(v);
        setCompleted(v ? subscriberProgress() : new Set());
      },
      completed,
      completeDay: (id) => setCompleted((prev) => new Set(prev).add(id)),
      resetProgress: () => setCompleted(new Set()),
    }),
    [isSubscriber, completed]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useMockSession() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useMockSession must be used inside MockSessionProvider');
  return ctx;
}
