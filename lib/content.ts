// App-facing program content and the pure join that builds it from Supabase rows.
//
// The screens read Program -> months -> weeks -> days -> exercises. The database
// stores the same tree as flat tables (see supabase/migrations 0001 and 0005);
// buildCatalog() joins them. Ids the app routes on are stable: a program's and an
// exercise's id is its slug (also used in store product ids), a day's id is its
// program_days row id (what progress points at).

export type Tag = string;

export interface Exercise {
  id: string; // slug
  title: string;
  sets: number;
  reps: string; // per set: "20 reps", "8 reps por pierna", "60 s por lado"
  restSeconds: number; // between sets; 0 = no rest screen
  load?: string; // "70%", "RPE 8", "20 kg"
  cues: string[]; // "Claves" in the player
  tutorialLength?: string; // "2:40", when the importer measured the video
  tutorialSummary: string;
  /** Extended tutorial with sound; "Ver tutorial" only shows when it exists. */
  tutorialUrl?: string;
  /** Silent demo clip that loops at the top of the player; undefined until it exists. */
  loopUrl?: string;
}

export interface Day {
  id: string;
  dayNumber: number; // training day within its week: Día 1, Día 2…
  title: string;
  subtitle: string;
  description: string;
  minutes: number;
  videoLength?: string;
  exercises: Exercise[];
}

export interface Week {
  id: string;
  number: number; // through the whole program: Semana 1..12
  days: Day[];
}

export interface Month {
  id: string;
  number: number;
  weeks: Week[];
}

export type ProgramLine = 'vert' | 'academy';

/**
 * Lines this build sells. Installs stay on old versions for months, so a program
 * of any other line (Academy, the bundle, anything newer) is listed as coming soon
 * here even when the catalog says it's available: an old build must never sell
 * the Vert subscription as if it covered content it doesn't.
 */
export const SOLD_LINES: readonly string[] = ['vert'];

const UPDATE_HINT: Record<string, string> = { es: 'Actualiza la app para verlo', en: 'Update the app to get it' };
export type ProgramKind = 'program' | 'course';

export interface Program {
  id: string; // slug
  title: string;
  subtitle: string;
  category: string; // eyebrow: "SALTO VERTICAL"
  summary: string; // card text in Explore
  /** Card text for small phones, where only two lines fit. */
  summaryShort?: string;
  description: string;
  equipment: string; // "Sin material"
  daysPerWeek: number;
  introVideoLength?: string;
  priceOnce: string; // "19,90 €", fallback until the store price loads
  tags: Tag[];
  featured: boolean;
  /** Listed in Explore as "Próximamente" but not openable. */
  comingSoon: boolean;
  /** Product line: Vert (physical training for basketball) or Academy (basketball skills). */
  line: ProgramLine;
  /** A program is a plan of weeks and days; a course teaches technique. */
  kind: ProgramKind;
  /** Tag on the card image, e.g. "HOME" / "GYM". */
  badge?: string;
  /** Optional line under a coming-soon card, e.g. "Disponible en enero". */
  launchHint?: string;
  /** Card photo in Explore (wide crop). */
  imageUrl?: string;
  /** Photo at the top of the program screen (taller); falls back to imageUrl. */
  coverUrl?: string;
  months: Month[];
}

export const WEEKS_PER_MONTH = 4;

// ---- Formatting -------------------------------------------------------------------

/** 150 -> "2:30" */
/** Rest for display; stored in seconds. 120 -> "2 min", 90 -> "1 min 30 s", 45 -> "45 s". */
export function formatRest(seconds: number): string {
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  if (!min) return `${sec} s`;
  return sec ? `${min} min ${sec} s` : `${min} min`;
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** 19.9 -> "19,90 €" (es-ES) / "€19.90" (en-US) */
export const formatEuros = (amount: number, locale = 'es-ES') =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(amount);

/** "6" -> "6 reps"; free text stays as written. */
const repsLabel = (reps: string) => (/^\d+$/.test(reps) ? `${reps} reps` : reps);

/** "3 × 20 reps · Cajón de 40 cm · 60 s descanso"; the rest wording comes from i18n. */
export function dosageOf(
  e: Pick<Exercise, 'sets' | 'reps' | 'restSeconds' | 'load'>,
  restLabel: (seconds: number) => string
): string {
  return [e.reps ? `${e.sets} × ${e.reps}` : undefined, e.load, e.restSeconds ? restLabel(e.restSeconds) : undefined]
    .filter(Boolean)
    .join(' · ');
}

// ---- Lookups ----------------------------------------------------------------------

export const allDays = (p: Program) => p.months.flatMap((m) => m.weeks.flatMap((w) => w.days));

export interface DayLocation {
  program: Program;
  month: Month;
  week: Week;
  day: Day;
}

export function findDayIn(programs: Program[], dayId: string): DayLocation | undefined {
  for (const program of programs)
    for (const month of program.months)
      for (const week of month.weeks)
        for (const day of week.days) if (day.id === dayId) return { program, month, week, day };
  return undefined;
}

export function findExerciseIn(programs: Program[], exerciseId: string): Exercise | undefined {
  for (const p of programs) for (const d of allDays(p)) for (const e of d.exercises) if (e.id === exerciseId) return e;
  return undefined;
}

/** Every tag in use, in the order programs list them. */
export const tagsOf = (programs: Program[]): Tag[] => [...new Set(programs.flatMap((p) => p.tags))];

// ---- Rows -> catalog --------------------------------------------------------------

/** Other languages for a row: {"en": {"title": "...", "tags": [...]}}. Base columns are Spanish. */
export type Translations = Record<string, Record<string, string | string[] | undefined> | undefined>;

/** A row's fields in `language`, falling back to the base (Spanish) value. */
function localized<T extends { translations?: Translations }>(row: T, language: string) {
  const t = row.translations?.[language] ?? {};
  return <K extends keyof T & string>(field: K): T[K] => {
    const v = t[field];
    return (v === undefined || v === '' ? row[field] : v) as T[K];
  };
}

export interface CatalogRows {
  programs: {
    id: string;
    slug: string;
    title: string;
    subtitle: string;
    description: string;
    label: string | null;
    summary: string | null;
    summary_short?: string | null;
    equipment: string | null;
    days_per_week: number | null;
    price_eur: number | string | null; // numeric arrives as a string from PostgREST
    tags: string[] | null;
    position: number;
    is_featured: boolean;
    status?: string | null; // 'available' | 'coming-soon'
    line?: string | null; // 'vert' | 'academy'
    kind?: string | null; // 'program' | 'course'
    translations?: Translations;
    badge?: string | null;
    launch_hint?: string | null;
    image_url: string | null;
    cover_url?: string | null;
    intro_video_id: string | null;
  }[];
  months: { id: string; program_id: string; position: number }[];
  weeks: { id: string; month_id: string; position: number }[];
  days: { id: string; week_id: string; day_of_week: number; workout_id: string }[];
  workouts: {
    id: string;
    title: string;
    subtitle: string | null;
    description: string | null;
    minutes: number | null;
    session_video_id: string | null;
    translations?: Translations;
  }[];
  workoutExercises: {
    workout_id: string;
    exercise_id: string;
    position: number;
    sets: number | null;
    reps: string | null;
    rest_seconds: number | null;
    load: string | null;
    translations?: Translations;
  }[];
  exercises: {
    id: string;
    slug: string;
    title: string;
    cues: string[] | null;
    tutorial_summary: string | null;
    tutorial_video_id: string | null;
    demo_video_id?: string | null;
    translations?: Translations;
  }[];
  videos: { id: string; duration_seconds: number | null; bucket?: string; storage_path?: string }[];
}

const groupBy = <T, K>(items: T[], key: (t: T) => K) => {
  const map = new Map<K, T[]>();
  for (const item of items) {
    const list = map.get(key(item));
    if (list) list.push(item);
    else map.set(key(item), [item]);
  }
  return map;
};
const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;

/** Programs with at least one training day, plus coming-soon ones, in Explore order. */
export function buildCatalog(
  rows: CatalogRows,
  {
    locale = 'es-ES',
    language = 'es',
    publicUrl,
  }: {
    locale?: string;
    language?: string;
    /** Public URL of a file in a public storage bucket (exercise loops live in "images"). */
    publicUrl?: (bucket: string, path: string) => string;
  } = {}
): Program[] {
  const videoLength = new Map(
    rows.videos.filter((v) => v.duration_seconds != null).map((v) => [v.id, formatClock(v.duration_seconds!)])
  );
  const lengthOf = (videoId: string | null) => (videoId ? videoLength.get(videoId) : undefined);
  // Only public-bucket videos have a plain URL; private ones would need signing.
  const videoUrl = new Map(
    rows.videos
      .filter((v) => publicUrl && v.bucket === 'images' && v.storage_path)
      .map((v) => [v.id, publicUrl!(v.bucket!, v.storage_path!)])
  );
  const exercisesById = new Map(rows.exercises.map((e) => [e.id, e]));
  const workoutsById = new Map(rows.workouts.map((w) => [w.id, w]));
  const prescriptions = groupBy(rows.workoutExercises, (we) => we.workout_id);
  const monthsByProgram = groupBy(rows.months, (m) => m.program_id);
  const weeksByMonth = groupBy(rows.weeks, (w) => w.month_id);
  const daysByWeek = groupBy(rows.days, (d) => d.week_id);

  // Workouts repeat across weeks, so build each one's exercise list once.
  const exerciseCache = new Map<string, Exercise[]>();
  const exercisesOf = (workoutId: string): Exercise[] => {
    let list = exerciseCache.get(workoutId);
    if (!list) {
      list = [...(prescriptions.get(workoutId) ?? [])].sort(byPosition).flatMap((we) => {
        const ex = exercisesById.get(we.exercise_id);
        if (!ex) return [];
        const exT = localized(ex, language);
        const weT = localized(we, language);
        const base = {
          sets: we.sets ?? 1,
          reps: repsLabel(weT('reps') ?? ''),
          restSeconds: we.rest_seconds ?? 0,
          load: weT('load') ?? undefined,
        };
        return [
          {
            id: ex.slug,
            title: exT('title'),
            ...base,
            cues: exT('cues') ?? [],
            tutorialLength: lengthOf(ex.tutorial_video_id),
            tutorialSummary: exT('tutorial_summary') ?? '',
            loopUrl: ex.demo_video_id ? videoUrl.get(ex.demo_video_id) : undefined,
            tutorialUrl: ex.tutorial_video_id ? videoUrl.get(ex.tutorial_video_id) : undefined,
          },
        ];
      });
      exerciseCache.set(workoutId, list);
    }
    return list;
  };

  return [...rows.programs]
    .sort((a, b) => a.position - b.position)
    .map((p): Program => {
      const pT = localized(p, language);
      const months = [...(monthsByProgram.get(p.id) ?? [])].sort(byPosition).map(
        (m): Month => ({
          id: m.id,
          number: m.position,
          weeks: [...(weeksByMonth.get(m.id) ?? [])].sort(byPosition).map(
            (w): Week => ({
              id: w.id,
              number: (m.position - 1) * WEEKS_PER_MONTH + w.position,
              days: [...(daysByWeek.get(w.id) ?? [])]
                .sort((a, b) => a.day_of_week - b.day_of_week)
                .flatMap((d): Day[] => {
                  const workout = workoutsById.get(d.workout_id);
                  if (!workout) return [];
                  const wT = localized(workout, language);
                  return [
                    {
                      id: d.id,
                      dayNumber: d.day_of_week,
                      title: wT('title'),
                      subtitle: wT('subtitle') ?? '',
                      description: wT('description') ?? '',
                      minutes: workout.minutes ?? 0,
                      videoLength: lengthOf(workout.session_video_id),
                      exercises: exercisesOf(workout.id),
                    },
                  ];
                }),
            })
          ).filter((w) => w.days.length > 0),
        })
      ).filter((m) => m.weeks.length > 0);

      const maxDaysInAWeek = Math.max(0, ...months.flatMap((m) => m.weeks.map((w) => w.days.length)));
      const price = p.price_eur == null ? null : Number(p.price_eur);
      const sold = SOLD_LINES.includes(p.line ?? 'vert');
      return {
        id: p.slug,
        title: pT('title'),
        subtitle: pT('subtitle'),
        category: pT('label') ?? '',
        summary: pT('summary') ?? pT('subtitle'),
        summaryShort: pT('summary_short') || undefined,
        description: pT('description'),
        equipment: pT('equipment') ?? '',
        daysPerWeek: p.days_per_week ?? maxDaysInAWeek,
        introVideoLength: lengthOf(p.intro_video_id),
        priceOnce: price == null || Number.isNaN(price) ? '' : formatEuros(price, locale),
        tags: pT('tags') ?? [],
        featured: p.is_featured,
        comingSoon: p.status === 'coming-soon' || !sold,
        line: p.line === 'academy' ? 'academy' : 'vert',
        kind: p.kind === 'course' ? 'course' : 'program',
        badge: pT('badge') || undefined,
        launchHint: (p.status !== 'coming-soon' && !sold ? UPDATE_HINT[language] ?? UPDATE_HINT.en : pT('launch_hint')) || undefined,
        imageUrl: p.image_url ?? undefined,
        coverUrl: p.cover_url ?? undefined,
        months,
      };
    })
    .filter((p) => p.comingSoon || p.months.length > 0);
}
