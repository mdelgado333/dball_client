import { supabase } from '../lib/supabase';
import { captureHandled } from '../lib/sentry';

export interface Completion {
  dayId: string;
  completedAt: string;
  durationSeconds?: number;
}

// completed_days (migration 0005): one row per user and program day, owner-only RLS.
class ProgressService {
  list = async (): Promise<Completion[]> => {
    const { data, error } = await supabase.from('completed_days').select('program_day_id, completed_at, duration_seconds');
    if (error) throw captureHandled(error, 'progress.list');
    return data.map((r) => ({
      dayId: r.program_day_id,
      completedAt: r.completed_at,
      durationSeconds: r.duration_seconds ?? undefined,
    }));
  };

  /** Idempotent: completing a day twice keeps the first completion. */
  save = async (completions: Completion[]) => {
    if (!completions.length) return;
    const rows = completions.map((c) => ({
      program_day_id: c.dayId,
      completed_at: c.completedAt,
      duration_seconds: c.durationSeconds ?? null,
    }));
    const { error } = await supabase
      .from('completed_days')
      .upsert(rows, { onConflict: 'user_id,program_day_id', ignoreDuplicates: true });
    if (error) throw captureHandled(error, 'progress.save');
  };

  clear = async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    const { error } = await supabase.from('completed_days').delete().eq('user_id', data.user.id);
    if (error) throw captureHandled(error, 'progress.clear');
  };
}

export default new ProgressService();
