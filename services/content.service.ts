import { supabase } from '../lib/supabase';
import { buildCatalog, type CatalogRows, type Program } from '../lib/content';
import { captureHandled } from '../lib/sentry';

// PostgREST caps a response at 1000 rows by default; page until a short page.
async function selectAll<T>(table: string, columns: string): Promise<T[]> {
  const PAGE = 1000;
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from(table).select(columns).range(from, from + PAGE - 1);
    if (error) throw captureHandled(error, `content.${table}`);
    out.push(...(data as T[]));
    if (data.length < PAGE) return out;
  }
}

class ContentService {
  // The whole catalog is a few programs: fetch the flat tables in parallel and
  // join them on the device (lib/content.ts). Writes are admin-only under RLS.
  getCatalog = async (): Promise<Program[]> => {
    const [programs, months, weeks, days, workouts, workoutExercises, exercises, videos] = await Promise.all([
      selectAll<CatalogRows['programs'][number]>(
        'programs',
        'id, slug, title, subtitle, description, label, summary, equipment, days_per_week, price_eur, tags, position, is_featured, image_url, intro_video_id'
      ),
      selectAll<CatalogRows['months'][number]>('program_months', 'id, program_id, position'),
      selectAll<CatalogRows['weeks'][number]>('program_weeks', 'id, month_id, position'),
      selectAll<CatalogRows['days'][number]>('program_days', 'id, week_id, day_of_week, workout_id'),
      selectAll<CatalogRows['workouts'][number]>('workouts', 'id, title, subtitle, description, minutes, session_video_id'),
      selectAll<CatalogRows['workoutExercises'][number]>(
        'workout_exercises',
        'workout_id, exercise_id, position, sets, reps, rest_seconds, load'
      ),
      selectAll<CatalogRows['exercises'][number]>('exercises', 'id, slug, title, cues, tutorial_summary, tutorial_video_id'),
      selectAll<CatalogRows['videos'][number]>('videos', 'id, duration_seconds'),
    ]);
    return buildCatalog({ programs, months, weeks, days, workouts, workoutExercises, exercises, videos });
  };
}

export default new ContentService();
