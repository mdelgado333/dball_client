import { CatalogRows, buildCatalog, dosageOf, formatEuros, findDayIn, findExerciseIn, formatClock, formatRest, tagsOf } from '../content';

const restLabel = (s: number) => `${s} s descanso`;

// Two months: month 1 has weeks 1-2, month 2 has week 1 (= Semana 5). One workout
// is reused on two days, the way schedule.csv ranges like "1-4" are stored.
function rows(overrides: Partial<CatalogRows> = {}): CatalogRows {
  return {
    programs: [
      {
        id: 'p-uuid',
        slug: 'painkillers',
        title: 'Painkillers',
        subtitle: 'Salta más sin dolor',
        description: 'Un plan de 3 meses.',
        label: 'SALTO VERTICAL',
        summary: 'Gana centímetros.',
        equipment: 'Sin material',
        days_per_week: null,
        price_eur: '19.90',
        tags: ['salto vertical', 'sin material'],
        position: 2,
        is_featured: true,
        image_url: null,
        intro_video_id: 'v-intro',
      },
      {
        id: 'empty-uuid',
        slug: 'coming-soon',
        title: 'Sin sesiones',
        subtitle: '-',
        description: 'Todavía sin schedule.',
        label: null,
        summary: null,
        equipment: null,
        days_per_week: 3,
        price_eur: null,
        tags: null,
        position: 1,
        is_featured: false,
        image_url: null,
        intro_video_id: null,
      },
    ],
    months: [
      { id: 'm2', program_id: 'p-uuid', position: 2 },
      { id: 'm1', program_id: 'p-uuid', position: 1 },
    ],
    weeks: [
      { id: 'w2', month_id: 'm1', position: 2 },
      { id: 'w1', month_id: 'm1', position: 1 },
      { id: 'w5', month_id: 'm2', position: 1 },
    ],
    days: [
      { id: 'd1-2', week_id: 'w1', day_of_week: 2, workout_id: 'wo-b' },
      { id: 'd1-1', week_id: 'w1', day_of_week: 1, workout_id: 'wo-a' },
      { id: 'd2-1', week_id: 'w2', day_of_week: 1, workout_id: 'wo-a' },
      { id: 'd5-1', week_id: 'w5', day_of_week: 1, workout_id: 'wo-b' },
    ],
    workouts: [
      { id: 'wo-a', title: 'Fuerza reactiva', subtitle: 'Rebote', description: 'Saltos cortos.', minutes: 40, session_video_id: null },
      { id: 'wo-b', title: 'Pliometría', subtitle: null, description: null, minutes: null, session_video_id: 'v-session' },
    ],
    workoutExercises: [
      { workout_id: 'wo-a', exercise_id: 'e-pogo', position: 2, sets: 3, reps: '20', rest_seconds: 60, load: 'RPE 7' },
      { workout_id: 'wo-a', exercise_id: 'e-box', position: 1, sets: 4, reps: '6 reps', rest_seconds: 90, load: null },
      { workout_id: 'wo-b', exercise_id: 'e-box', position: 1, sets: null, reps: '30 s', rest_seconds: null, load: null },
    ],
    exercises: [
      { id: 'e-box', slug: 'box-jumps', title: 'Saltos al cajón', cues: ['Aterriza en silencio'], tutorial_summary: 'Altura del cajón', tutorial_video_id: 'v-tut' },
      { id: 'e-pogo', slug: 'pogo-jumps', title: 'Pogo jumps', cues: null, tutorial_summary: null, tutorial_video_id: null },
    ],
    videos: [
      { id: 'v-intro', duration_seconds: 150 },
      { id: 'v-session', duration_seconds: 370 },
      { id: 'v-tut', duration_seconds: null },
    ],
    ...overrides,
  };
}

describe('buildCatalog', () => {
  const [program, ...rest] = buildCatalog(rows());

  it('drops programs without any training day', () => {
    expect(rest).toEqual([]);
    expect(program.id).toBe('painkillers');
  });

  it('keeps coming-soon programs even without training days', () => {
    const r = rows();
    const soon = buildCatalog({ ...r, programs: r.programs.map((p) => (p.slug === 'coming-soon' ? { ...p, status: 'coming-soon' } : p)) }).find((p) => p.id === 'coming-soon');
    expect(soon).toMatchObject({ id: 'coming-soon', comingSoon: true, months: [] });
    expect(program).toMatchObject({ badge: undefined, launchHint: undefined });
    expect(program.comingSoon).toBe(false);
  });

  it('reads line and kind, defaulting to a Vert program', () => {
    expect(program).toMatchObject({ line: 'vert', kind: 'program' });
    const r = rows();
    const soon = buildCatalog({
      ...r,
      programs: r.programs.map((p) => (p.slug === 'coming-soon' ? { ...p, status: 'coming-soon', line: 'academy', kind: 'course' } : p)),
    }).find((p) => p.id === 'coming-soon');
    expect(soon).toMatchObject({ line: 'academy', kind: 'course' });
  });

  it('lists lines this build does not sell as coming soon, with an update hint', () => {
    const r = rows();
    for (const line of ['academy', 'bundle']) {
      const p = buildCatalog({ ...r, programs: r.programs.map((x) => ({ ...x, status: 'available', line, launch_hint: 'Enero' })) }, { language: 'en' }).find((x) => x.id === 'painkillers');
      expect(p).toMatchObject({ id: 'painkillers', comingSoon: true, launchHint: 'Update the app to get it' });
    }
    const [vert] = buildCatalog({ ...r, programs: r.programs.map((x) => ({ ...x, status: 'available', line: 'vert' })) });
    expect(vert.comingSoon).toBe(false);
  });

  it('gives an exercise its loop URL when the demo video is in the public bucket', () => {
    const r = rows();
    const ex = r.exercises[0];
    const catalog = buildCatalog(
      {
        ...r,
        exercises: r.exercises.map((e) => (e.id === ex.id ? { ...e, demo_video_id: 'v-loop' } : e)),
        videos: [...r.videos, { id: 'v-loop', duration_seconds: null, bucket: 'images', storage_path: 'exercise-loops/a.mp4' }],
      },
      { publicUrl: (bucket, path) => `https://cdn.test/${bucket}/${path}` }
    );
    const exercises = catalog.flatMap((p) => p.months.flatMap((m) => m.weeks.flatMap((w) => w.days.flatMap((d) => d.exercises))));
    expect(exercises.find((e) => e.id === ex.slug)?.loopUrl).toBe('https://cdn.test/images/exercise-loops/a.mp4');
    expect(exercises.find((e) => e.id !== ex.slug)?.loopUrl).toBeUndefined();
  });

  it('gives an exercise its tutorial URL and length when the tutorial is uploaded', () => {
    const r = rows();
    const catalog = buildCatalog(
      {
        ...r,
        exercises: r.exercises.map((e) => (e.slug === 'pogo-jumps' ? { ...e, tutorial_video_id: 'v-tutorial' } : e)),
        videos: [...r.videos, { id: 'v-tutorial', duration_seconds: 95, bucket: 'images', storage_path: 'exercise-tutorials/pogo.mp4' }],
      },
      { publicUrl: (bucket, path) => `https://cdn.test/${bucket}/${path}` }
    );
    const pogo = catalog[0].months[0].weeks[0].days[0].exercises.find((e) => e.id === 'pogo-jumps');
    expect(pogo).toMatchObject({ tutorialUrl: 'https://cdn.test/images/exercise-tutorials/pogo.mp4', tutorialLength: '1:35' });
    // box-jumps' tutorial row is in the private bucket: no URL, so no button.
    expect(catalog[0].months[0].weeks[0].days[0].exercises.find((e) => e.id === 'box-jumps')?.tutorialUrl).toBeUndefined();
  });

  it('reads the card photo and the cover photo', () => {
    const r = rows();
    const [p] = buildCatalog({ ...r, programs: r.programs.map((x) => ({ ...x, image_url: 'card.jpg', cover_url: 'cover.jpg' })) });
    expect(p).toMatchObject({ imageUrl: 'card.jpg', coverUrl: 'cover.jpg' });
    expect(program.coverUrl).toBeUndefined();
  });

  it('maps program fields, using the slug as id', () => {
    expect(program).toMatchObject({
      title: 'Painkillers',
      category: 'SALTO VERTICAL',
      equipment: 'Sin material',
      priceOnce: formatEuros(19.9),
      introVideoLength: '2:30',
      tags: ['salto vertical', 'sin material'],
      featured: true,
    });
  });

  it('orders months, weeks and days, numbering weeks through the program', () => {
    expect(program.months.map((m) => m.number)).toEqual([1, 2]);
    expect(program.months.flatMap((m) => m.weeks.map((w) => w.number))).toEqual([1, 2, 5]);
    expect(program.months[0].weeks[0].days.map((d) => d.id)).toEqual(['d1-1', 'd1-2']);
  });

  it('falls back to the busiest week for days per week', () => {
    expect(program.daysPerWeek).toBe(2);
  });

  it('builds each day from its workout, with exercises in order', () => {
    const day = program.months[0].weeks[0].days[0];
    expect(day).toMatchObject({ dayNumber: 1, title: 'Fuerza reactiva', minutes: 40, videoLength: undefined });
    expect(day.exercises.map((e) => e.id)).toEqual(['box-jumps', 'pogo-jumps']);
    expect(day.exercises[1]).toMatchObject({ reps: '20 reps', load: 'RPE 7', cues: [] });
    expect(dosageOf(day.exercises[1], restLabel)).toBe('3 × 20 reps · RPE 7 · 60 s descanso');
  });

  it('fills defaults for missing workout fields', () => {
    const day = program.months[0].weeks[0].days[1];
    expect(day).toMatchObject({ subtitle: '', description: '', minutes: 0, videoLength: '6:10' });
    expect(day.exercises[0]).toMatchObject({ sets: 1, reps: '30 s', restSeconds: 0, tutorialLength: undefined });
    expect(dosageOf(day.exercises[0], restLabel)).toBe('1 × 30 s');
  });

  it('skips days whose workout is missing and weeks left empty', () => {
    const [p] = buildCatalog(rows({ days: [{ id: 'd1-1', week_id: 'w1', day_of_week: 1, workout_id: 'gone' }, ...rows().days.slice(2)] }));
    expect(p.months.flatMap((m) => m.weeks.map((w) => w.number))).toEqual([2, 5]);
  });
});

describe('translations', () => {
  const r = rows();
  const translated: CatalogRows = {
    ...r,
    programs: r.programs.map((p) =>
      p.slug === 'painkillers'
        ? { ...p, translations: { en: { title: 'Painkillers EN', summary: 'Jump higher, pain free.', tags: ['vertical jump'] } } }
        : p
    ),
    workouts: r.workouts.map((w) => (w.id === 'wo-a' ? { ...w, translations: { en: { title: 'Reactive strength' } } } : w)),
    exercises: r.exercises.map((e) =>
      e.slug === 'box-jumps' ? { ...e, translations: { en: { title: 'Box jumps', cues: ['Land quietly'] } } } : e
    ),
    workoutExercises: r.workoutExercises.map((we) =>
      we.exercise_id === 'e-pogo' ? { ...we, translations: { en: { load: 'RPE 7 (EN)' } } } : we
    ),
  };

  it('uses the English texts when asked, falling back to Spanish where missing', () => {
    const [p] = buildCatalog(translated, { language: 'en' });
    expect(p).toMatchObject({ title: 'Painkillers EN', summary: 'Jump higher, pain free.', subtitle: 'Salta más sin dolor', tags: ['vertical jump'] });
    const day = p.months[0].weeks[0].days[0];
    expect(day.title).toBe('Reactive strength');
    expect(day.exercises[0]).toMatchObject({ title: 'Box jumps', cues: ['Land quietly'] });
    expect(day.exercises[1]).toMatchObject({ title: 'Pogo jumps', load: 'RPE 7 (EN)' });
  });

  it('keeps Spanish by default', () => {
    const [p] = buildCatalog(translated);
    expect(p.title).toBe('Painkillers');
    expect(p.months[0].weeks[0].days[0].exercises[0].title).toBe('Saltos al cajón');
  });
});

describe('lookups', () => {
  const programs = buildCatalog(rows());

  it('finds a day with its week and month', () => {
    const found = findDayIn(programs, 'd5-1')!;
    expect(found.program.id).toBe('painkillers');
    expect(found.month.number).toBe(2);
    expect(found.week.number).toBe(5);
    expect(findDayIn(programs, 'nope')).toBeUndefined();
  });

  it('finds an exercise by slug', () => {
    expect(findExerciseIn(programs, 'pogo-jumps')?.title).toBe('Pogo jumps');
  });

  it('lists tags once, in order', () => {
    expect(tagsOf([...programs, { ...programs[0], id: 'x', tags: ['sin material', 'gym only'] }])).toEqual([
      'salto vertical',
      'sin material',
      'gym only',
    ]);
  });
});

describe('formatting', () => {
  it('formats euros for the user locale', () => {
    expect(formatEuros(19.9, 'es-ES')).toMatch(/^19,90\s€$/);
    expect(formatEuros(19.9, 'en-US')).toBe('€19.90');
  });

  it.each([
    [45, '45 s'],
    [60, '1 min'],
    [90, '1 min 30 s'],
    [180, '3 min'],
  ])('formatRest(%i) = %s', (s, out) => expect(formatRest(s)).toBe(out));

  it.each([
    [0, '0:00'],
    [59, '0:59'],
    [150, '2:30'],
    [600, '10:00'],
  ])('formatClock(%i) = %s', (s, out) => expect(formatClock(s)).toBe(out));

  it('builds a dosage without empty parts', () => {
    expect(dosageOf({ sets: 3, reps: '8 reps por pierna', restSeconds: 0 }, restLabel)).toBe('3 × 8 reps por pierna');
    expect(dosageOf({ sets: 1, reps: '', restSeconds: 0, load: 'Cajón de 20 cm' }, restLabel)).toBe('Cajón de 20 cm');
  });
});
