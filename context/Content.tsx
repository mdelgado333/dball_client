// Program catalog for every screen. Shows the last copy saved on the device right
// away, then refreshes from Supabase, so the app opens instantly and works offline
// once it has loaded once.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ContentService from '../services/content.service';
import i18n from '../i18n';
import { DayLocation, Exercise, Program, Tag, findDayIn, findExerciseIn, tagsOf } from '../lib/content';

// One cached copy per UI language, since the catalog is built in that language.
const cacheKey = () => `content-catalog-v2-${i18n.language}`;

export type ContentStatus = 'loading' | 'ready' | 'error';

interface ContentState {
  programs: Program[];
  /** 'loading' only until the first copy (cached or fresh) is available. */
  status: ContentStatus;
  reload: () => Promise<void>;
  tags: Tag[];
  findProgram: (id: string) => Program | undefined;
  findDay: (dayId: string) => DayLocation | undefined;
  findExercise: (exerciseId: string) => Exercise | undefined;
}

const Ctx = createContext<ContentState | null>(null);

export function ContentProvider({ children }: { children: React.ReactNode }) {
  const [programs, setPrograms] = useState<Program[] | null>(null);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    try {
      const fresh = await ContentService.getCatalog();
      setPrograms(fresh);
      setFailed(false);
      AsyncStorage.setItem(cacheKey(), JSON.stringify(fresh)).catch(() => {});
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(cacheKey())
      .then((raw) => {
        if (raw) setPrograms((current) => current ?? (JSON.parse(raw) as Program[]));
      })
      .catch(() => {});
    reload();
    // Prices are formatted for the UI language: refetch when the user switches it.
    const onLanguage = () => void reload();
    i18n.on('languageChanged', onLanguage);
    return () => i18n.off('languageChanged', onLanguage);
  }, [reload]);

  const value = useMemo<ContentState>(() => {
    const list = programs ?? [];
    return {
      programs: list,
      status: programs ? 'ready' : failed ? 'error' : 'loading',
      reload,
      tags: tagsOf(list),
      findProgram: (id) => list.find((p) => p.id === id),
      findDay: (dayId) => findDayIn(list, dayId),
      findExercise: (exerciseId) => findExerciseIn(list, exerciseId),
    };
  }, [programs, failed, reload]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useContent() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useContent must be used inside ContentProvider');
  return ctx;
}
