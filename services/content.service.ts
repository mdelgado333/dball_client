import { supabase } from '../lib/supabase';
import { buildCatalog, type CatalogRows, type Program } from '../lib/content';
import { currentLanguage, getLocale } from '../i18n';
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
        // '*' so optional card columns (status, badge, launch_hint) are read when present.
        '*'
      ),
      selectAll<CatalogRows['months'][number]>('program_months', 'id, program_id, position'),
      selectAll<CatalogRows['weeks'][number]>('program_weeks', 'id, month_id, position'),
      selectAll<CatalogRows['days'][number]>('program_days', 'id, week_id, day_of_week, workout_id'),
      selectAll<CatalogRows['workouts'][number]>('workouts', 'id, title, subtitle, description, minutes, session_video_id, translations'),
      selectAll<CatalogRows['workoutExercises'][number]>(
        'workout_exercises',
        'workout_id, exercise_id, position, sets, reps, rest_seconds, load, translations'
      ),
      selectAll<CatalogRows['exercises'][number]>('exercises', 'id, slug, title, cues, tutorial_summary, tutorial_video_id, demo_video_id, translations'),
      selectAll<CatalogRows['videos'][number]>('videos', 'id, duration_seconds, bucket, storage_path'),
    ]);
    return buildCatalog({ programs, months, weeks, days, workouts, workoutExercises, exercises, videos }, {
      locale: getLocale(),
      language: currentLanguage(),
      publicUrl: (bucket, path) => supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl,
    });
  };
}

export default new ContentService();
