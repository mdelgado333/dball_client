#!/usr/bin/env node
// Loads content/programs.csv, exercises.csv and schedule.csv into Supabase.
//
//   node scripts/import-content.mjs                 # validate only, prints a summary
//   node --env-file=.env.local scripts/import-content.mjs --apply
//   node --env-file=.env.local scripts/import-content.mjs --apply --prune
//
// --apply needs EXPO_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (Dashboard
// > Project Settings > API). The service role key bypasses RLS: keep it in
// .env.local, never in an EXPO_PUBLIC_ variable or the app bundle.
//
// Rows are upserted on stable keys (slugs, positions), so re-running after
// editing a sheet updates in place and keeps users' progress. Days, weeks and
// months a program no longer has are removed. --prune also deletes programs
// that are not in programs.csv (e.g. the demo seed).
//
// Exercise loop videos: exercises.csv demo_video names a file (e.g. "06a Pin half
// squat.mp4"). It is stored in the public images bucket under exercise-loops/ and
// linked as the exercise's demo video. --videos <dir> uploads those files from
// <dir> first (the compressed clips, not the camera originals):
//
//   node --env-file=.env.local scripts/import-content.mjs --apply --videos ../video-loops

import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = process.env.CONTENT_DIR ?? join(ROOT, 'content');
const WEEKS_PER_MONTH = 4;
// Exercise loops are short, silent and not premium on their own, so they go in the
// public images bucket and play straight from the CDN (see 0001_init.sql §10).
const LOOP_BUCKET = 'images';
const LOOP_PREFIX = 'exercise-loops/';
// Version suffix on every loop's storage name. The app caches each loop on the
// device by file name (lib/videoCache.ts) and the CDN keeps it for a day, so
// re-uploading a clip under the same name would leave users on the old one. Bump
// this (v3, v4…) and re-run with --videos whenever loops are replaced.
export const LOOP_VERSION = 'v2';

// Extended exercise tutorials: exercises.csv tutorial_video names a file in the same
// --videos folder. Same public bucket, under exercise-tutorials/; the importer reads
// its length with ffprobe. The app shows "Ver tutorial" only for exercises that have
// one, so tutorials can be added after release without a new build.
const TUTORIAL_PREFIX = 'exercise-tutorials/';

// A session's minutes, when schedule.csv leaves them empty: per exercise
// sets × work + (sets − 1) × rest, plus a minute to change exercise. Work is the
// hold for "20 s" reps (or "5 aguantes de 10 s"), or SECONDS_PER_REP per rep for
// "12" or "1 salto", doubled "por pierna" / "por lado".
const SECONDS_PER_REP = 4;
const CHANGE_SECONDS = 60;

/** Seconds a session takes, or null when an exercise's reps can't be read. */
export function estimateSeconds(exercises) {
  let total = Math.max(0, exercises.length - 1) * CHANGE_SECONDS;
  for (const e of exercises) {
    const sets = e.sets ?? 1;
    // "por pierna" / "per leg": both legs back to back, so twice the work.
    const sides = /\s(por pierna|por lado|per leg|per side)$/i.test(e.reps ?? '') ? 2 : 1;
    const amount = (e.reps ?? '').replace(/\s(por pierna|por lado|per leg|per side)$/i, '');
    const hold = amount.match(/^(\d+)\s*s$/i);
    // "5 aguantes de 10 s" / "5 holds of 10 s": several short holds per set.
    const holds = amount.match(/^(\d+)\s*(aguantes|holds)\s+(de|of)\s+(\d+)\s*s$/i);
    // "1 salto" / "1 jump" counts like a rep.
    const reps = amount.match(/^(\d+)(\s*(reps?|saltos?|jumps?))?$/i);
    const work = hold
      ? Number(hold[1]) * sides
      : holds
        ? Number(holds[1]) * Number(holds[4]) * sides
        : reps
          ? Number(reps[1]) * SECONDS_PER_REP * sides
          : null;
    if (work == null) return null;
    total += sets * work + (sets - 1) * (e.rest_seconds ?? 0);
  }
  return total;
}

/** "06a Pin half squat.mp4" -> "exercise-loops/06a-pin-half-squat-v2.mp4" */
export function loopPath(file, prefix = LOOP_PREFIX, version = LOOP_VERSION) {
  const ext = (file.match(/\.[a-z0-9]+$/i)?.[0] ?? '.mp4').toLowerCase();
  const base = file
    .slice(0, file.length - ext.length)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${prefix}${base}${version ? `-${version}` : ''}${ext}`;
}

export const tutorialPath = (file) => loopPath(file, TUTORIAL_PREFIX, '');

// ---- CSV ----------------------------------------------------------------------

/** RFC 4180: quoted fields, "" escapes, commas and newlines inside quotes. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (field += '"'), i++;
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') row.push(field), (field = '');
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field), rows.push(row), (row = []), (field = '');
    } else field += c;
  }
  if (field !== '' || row.length) row.push(field), rows.push(row);
  const nonEmpty = rows.filter((r) => r.some((f) => f.trim() !== ''));
  const [header, ...body] = nonEmpty;
  if (!header) return [];
  const keys = header.map((h) => h.trim());
  // line = spreadsheet row number, for error messages
  return body.map((r, i) => ({ line: i + 2, ...Object.fromEntries(keys.map((k, j) => [k, (r[j] ?? '').trim()])) }));
}

const readSheet = (name) => parseCsv(readFileSync(join(CONTENT, name), 'utf8'));

// ---- Validation + shaping -------------------------------------------------------

const list = (s) => s.split('|').map((x) => x.trim()).filter(Boolean);
// Other languages, from the sheets' <column>_<lang> columns: {"en": {"title": ...}}.
const LANGUAGES = ['en'];
function translations(row, fields, { lists = [], rename = {} } = {}) {
  const out = {};
  for (const lang of LANGUAGES) {
    const t = {};
    for (const f of fields) {
      const v = row[`${f}_${lang}`];
      if (!v) continue;
      t[rename[f] ?? f] = lists.includes(f) ? list(v).map((x) => (f === 'tags' ? x.toLowerCase() : x)) : v;
    }
    if (Object.keys(t).length) out[lang] = t;
  }
  return out;
}

// Pricing rule: buying a program once costs 1.5–2× its length in monthly subscription,
// so subscribing is the better deal in the long run.
const MONTHLY_EUR = 9.9;
const PRICE_VS_SUB = [1.5, 2];

const SUMMARY_MAX = 75;
const SUMMARY_SHORT_MAX = 50;
const int = (s) => (s === '' ? null : Number.parseInt(s, 10));
const euros = (s) => (s === '' ? null : Number(s.replace(/\s|€/g, '').replace(',', '.')));
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const WEEKDAYS = new Set(['L', 'M', 'X', 'J', 'V', 'S', 'D']);

export function buildContent({ programs: pRows, exercises: eRows, schedule: sRows }) {
  const errors = [];
  const warnings = [];
  const err = (sheet, line, msg) => errors.push(`${sheet}:${line}  ${msg}`);
  const warn = (sheet, line, msg) => warnings.push(`${sheet}:${line}  ${msg}`);

  // programs
  const programs = new Map();
  pRows.forEach((r, i) => {
    const at = (m) => err('programs.csv', r.line, m);
    if (!SLUG.test(r.id)) return at(`id "${r.id}" must be lowercase letters, numbers and dashes`);
    if (programs.has(r.id)) return at(`id "${r.id}" is repeated`);
    for (const k of ['title', 'subtitle', 'description']) if (!r[k]) at(`${k} is empty`);
    if (r.description && r.description.length < 10) at('description must be at least 10 characters');
    // Explore cards show 3 lines of summary on big phones (~75 characters) and 2 on
    // small ones (~50), where summary_short is used when present.
    if (r.summary && r.summary.length > SUMMARY_MAX)
      warn('programs.csv', r.line, `summary is ${r.summary.length} characters; big phones show about ${SUMMARY_MAX}, so it will be cut`);
    const short = r.summary_short || r.summary || '';
    if (short.length > SUMMARY_SHORT_MAX)
      warn('programs.csv', r.line, `${r.summary_short ? 'summary_short' : 'summary'} is ${short.length} characters; small phones show about ${SUMMARY_SHORT_MAX}${r.summary_short ? '' : ' (add a summary_short)'}`);
    const status = (r.status || 'available').toLowerCase();
    if (!['available', 'coming-soon'].includes(status)) at(`status must be available or coming-soon, not "${r.status}"`);
    const comingSoon = status === 'coming-soon';
    for (const col of ['image', 'cover']) {
      if (r[col] && !/\.jpe?g$/i.test(r[col])) at(`${col} "${r[col]}" must be a .jpg`);
      else if (r[col] && !existsSync(join(CONTENT, 'images', r[col]))) at(`${col} "${r[col]}" is not in content/images/`);
    }
    // The CSV column is product_line: "line" is taken by the row's line number.
    const productLine = (r.product_line || 'vert').toLowerCase();
    if (!['vert', 'academy'].includes(productLine)) at(`product_line must be vert or academy, not "${r.product_line}"`);
    // LOWER / UPPER body is a Vert thing: required there, not allowed for Academy.
    const category = (r.category || '').toUpperCase() || null;
    if (productLine === 'vert' && !['LOWER', 'UPPER'].includes(category)) at(`category must be LOWER or UPPER for Vert, not "${r.category}"`);
    if (productLine === 'academy' && category) at(`category is only for Vert; leave it empty for Academy (got "${r.category}")`);
    const kind = (r.kind || 'program').toLowerCase();
    if (!['program', 'course'].includes(kind)) at(`kind must be program or course, not "${r.kind}"`);
    const months = int(r.months ?? '') ?? (comingSoon ? 0 : null);
    if (!comingSoon && !(months >= 1)) at('months must be 1 or more');
    const daysPerWeek = int(r.days_per_week);
    if (daysPerWeek !== null && !(daysPerWeek >= 1 && daysPerWeek <= 7)) at('days_per_week must be 1 to 7');
    const suggested = list(r.suggested_days ?? '').map((d) => d.toUpperCase());
    for (const d of suggested) if (!WEEKDAYS.has(d)) at(`suggested_days: "${d}" is not one of L M X J V S D`);
    const price = euros(r.price_eur ?? '');
    if (price !== null && Number.isNaN(price)) at(`price_eur "${r.price_eur}" is not a number`);
    else if (price !== null && int(r.months ?? '') >= 1) {
      const sub = int(r.months) * MONTHLY_EUR;
      const ratio = price / sub;
      // 3 % slack so ,90 prices just over the line (79,90 € for 4 months = 2.02×) pass.
      if (ratio < PRICE_VS_SUB[0] * 0.97 || ratio > PRICE_VS_SUB[1] * 1.03)
        warn(
          'programs.csv',
          r.line,
          `price_eur ${price} is ${ratio.toFixed(2)}× the subscription for ${r.months} months (${sub.toFixed(2)} €); aim for ${PRICE_VS_SUB.join('–')}× (${(sub * PRICE_VS_SUB[0]).toFixed(2)}–${(sub * PRICE_VS_SUB[1]).toFixed(2)} €)`
        );
    }
    programs.set(r.id, {
      slug: r.id,
      title: r.title,
      subtitle: r.subtitle,
      description: r.description,
      type_of_content: category,
      label: r.label || null,
      summary: r.summary || null,
      summary_short: r.summary_short || null,
      equipment: r.equipment || null,
      days_per_week: daysPerWeek,
      suggested_days: suggested,
      min_rest_hours: int(r.min_rest_hours ?? ''),
      price_eur: price,
      tags: list(r.tags ?? '').map((t) => t.toLowerCase()),
      is_featured: /^(yes|si|sí|true|1|x)$/i.test(r.featured ?? ''),
      status,
      line: productLine,
      kind,
      badge: r.badge || null,
      launch_hint: r.launch_hint || null,
      image: r.image || null,
      cover: r.cover || null,
      translations: translations(
        r,
        ['title', 'subtitle', 'label', 'summary', 'summary_short', 'description', 'equipment', 'tags', 'badge', 'launch_hint'],
        { lists: ['tags'] }
      ),
      position: i + 1,
      months,
    });
  });

  // exercises
  const exercises = new Map();
  eRows.forEach((r) => {
    const at = (m) => err('exercises.csv', r.line, m);
    if (!SLUG.test(r.id)) return at(`id "${r.id}" must be lowercase letters, numbers and dashes`);
    if (exercises.has(r.id)) return at(`id "${r.id}" is repeated`);
    if (!r.title) at('title is empty');
    if (r.demo_video && !/\.mp4$/i.test(r.demo_video)) at(`demo_video "${r.demo_video}" must be an .mp4 file`);
    if (r.tutorial_video && !/\.mp4$/i.test(r.tutorial_video)) at(`tutorial_video "${r.tutorial_video}" must be an .mp4 file`);
    exercises.set(r.id, {
      slug: r.id,
      title: r.title,
      cues: list(r.cues ?? ''),
      tutorial_summary: r.tutorial_summary || null,
      translations: translations(r, ['title', 'cues', 'tutorial_summary'], { lists: ['cues'] }),
      demo_video: r.demo_video || null,
      tutorial_video: r.tutorial_video || null,
    });
  });

  // schedule: one workout per (program, week range, day)
  const workouts = new Map(); // slug -> workout
  const slots = new Map(); // `${program}|${week}|${day}` -> workout slug
  const exerciseCategory = new Map();
  for (const r of sRows) {
    const at = (m) => err('schedule.csv', r.line, m);
    const program = programs.get(r.program_id);
    if (!program) {
      at(`program_id "${r.program_id}" is not in programs.csv`);
      continue;
    }
    const m = r.weeks.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!m) {
      at(`weeks "${r.weeks}" must be a number (5) or a range (1-4)`);
      continue;
    }
    const from = Number(m[1]);
    const to = Number(m[2] ?? m[1]);
    const maxWeek = (program.months ?? 0) * WEEKS_PER_MONTH;
    if (from < 1 || to < from) at(`weeks "${r.weeks}" is not a valid range`);
    if (to > maxWeek) at(`week ${to} is past the end of a ${program.months}-month program (${maxWeek} weeks)`);
    const day = int(r.day);
    if (!day || day < 1 || day > 7) {
      at(`day "${r.day}" must be 1 to 7`);
      continue;
    }
    const exercise = exercises.get(r.exercise_id);
    if (!exercise) at(`exercise_id "${r.exercise_id}" is not in exercises.csv`);
    else if (!exerciseCategory.has(r.exercise_id)) exerciseCategory.set(r.exercise_id, program.type_of_content);
    const order = int(r.order);
    if (!order || order < 1) at(`order "${r.order}" must be 1 or more`);
    const sets = int(r.sets);
    if (r.sets !== '' && !(sets >= 1)) at(`sets "${r.sets}" must be 1 or more`);
    const rest = int(r.rest_seconds);
    if (r.rest_seconds !== '' && !(rest >= 0)) at(`rest_seconds "${r.rest_seconds}" must be 0 or more`);

    const slug = `${program.slug}-w${from}${to > from ? `-${to}` : ''}-d${day}`;
    let w = workouts.get(slug);
    if (!w) {
      if (!r.day_title) at('day_title is empty');
      w = {
        slug,
        program: program.slug,
        weeks: [from, to],
        day,
        title: r.day_title,
        subtitle: r.day_subtitle ?? '',
        description: r.day_description || null,
        minutes: int(r.minutes ?? ''),
        type_of_content: program.type_of_content,
        translations: translations(r, ['day_title', 'day_subtitle', 'day_description'], {
          rename: { day_title: 'title', day_subtitle: 'subtitle', day_description: 'description' },
        }),
        exercises: [],
        line: r.line,
      };
      workouts.set(slug, w);
      for (let wk = from; wk <= to; wk++) {
        const key = `${program.slug}|${wk}|${day}`;
        const taken = slots.get(key);
        if (taken) at(`week ${wk} day ${day} is already scheduled by another row group (${taken})`);
        else slots.set(key, slug);
      }
    } else if (w.title !== r.day_title) {
      warn('schedule.csv', r.line, `day_title "${r.day_title}" differs from "${w.title}" on line ${w.line}; using the first`);
    }
    if (order && w.exercises.some((e) => e.position === order))
      at(`order ${order} is repeated in ${program.slug} weeks ${r.weeks} day ${day}`);
    w.exercises.push({
      position: order,
      exercise: r.exercise_id,
      sets,
      reps: r.reps || null,
      rest_seconds: rest,
      load: r.load || null,
      translations: translations(r, ['reps', 'load']),
    });
  }

  for (const w of workouts.values()) {
    w.exercises.sort((a, b) => a.position - b.position);
    if (w.minutes == null) {
      const seconds = estimateSeconds(w.exercises);
      if (seconds == null) warnings.push(`schedule.csv  ${w.slug}: can't estimate minutes from the reps; fill the minutes column`);
      else w.minutes = Math.ceil(seconds / 60);
    }
  }

  for (const p of programs.values()) {
    const weeks = new Set([...slots.keys()].filter((k) => k.startsWith(`${p.slug}|`)).map((k) => Number(k.split('|')[1])));
    if (!weeks.size) {
      if (p.status !== 'coming-soon') warnings.push(`programs.csv  "${p.slug}" has no rows in schedule.csv yet`);
    }
    else {
      const missing = [];
      for (let wk = 1; wk <= p.months * WEEKS_PER_MONTH; wk++) if (!weeks.has(wk)) missing.push(wk);
      if (missing.length) warnings.push(`schedule.csv  "${p.slug}" has no sessions in week(s) ${missing.join(', ')}`);
    }
  }
  for (const id of exercises.keys())
    if (!exerciseCategory.has(id)) warnings.push(`exercises.csv  "${id}" is not used in schedule.csv`);

  return { programs, exercises, exerciseCategory, workouts, slots, errors, warnings };
}

// ---- Upload ---------------------------------------------------------------------

async function apply(content, { prune, videosDir }) {
  const { createClient } = await import('@supabase/supabase-js');
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Set EXPO_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (e.g. in .env.local)');
  const db = createClient(url, key, { auth: { persistSession: false } });
  const q = async (promise) => {
    const { data, error } = await promise;
    if (error) throw new Error(error.message);
    return data;
  };

  // exercise loops and tutorials: upload the files (with --videos) and upsert their rows
  const exercisesList = [...content.exercises.values()];
  const media = [
    ...[...new Set(exercisesList.map((e) => e.demo_video).filter(Boolean))].map((file) => ({ file, path: loopPath(file), tutorial: false })),
    ...[...new Set(exercisesList.map((e) => e.tutorial_video).filter(Boolean))].map((file) => ({ file, path: tutorialPath(file), tutorial: true })),
  ];
  const durations = new Map();
  if (videosDir) {
    const { execFileSync } = await import('node:child_process');
    for (const { file, path, tutorial } of media) {
      const source = join(videosDir, file);
      if (!existsSync(source)) throw new Error(`--videos: ${source} not found`);
      if (!tutorial) {
        // Loops play in a square box with no sound (app/workout/[dayId].tsx).
        const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', source], { encoding: 'utf8' }));
        const video = probe.streams.find((st) => st.codec_type === 'video');
        if (!video || video.width !== video.height) throw new Error(`--videos: ${file} must be square (is ${video?.width}×${video?.height})`);
        if (probe.streams.some((st) => st.codec_type === 'audio')) throw new Error(`--videos: ${file} has an audio track; loops must be silent`);
      }
      await q(
        db.storage.from(LOOP_BUCKET).upload(path, readFileSync(source), { contentType: 'video/mp4', cacheControl: '86400', upsert: true })
      );
      if (tutorial) {
        const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', source], { encoding: 'utf8' });
        durations.set(path, Math.round(Number(out.trim())));
      }
    }
    const tutorials = media.filter((m) => m.tutorial).length;
    console.log(`  uploaded ${media.length - tutorials} loop video(s) and ${tutorials} tutorial(s)`);
  } else {
    // Without --videos, every linked file must already be in storage (e.g. after a
    // LOOP_VERSION bump the new names exist only once uploaded).
    const missing = [];
    for (const dir of [LOOP_PREFIX, TUTORIAL_PREFIX]) {
      const inDir = media.filter((m) => m.path.startsWith(dir));
      if (!inDir.length) continue;
      const listed = await q(db.storage.from(LOOP_BUCKET).list(dir.replace(/\/$/, ''), { limit: 1000 }));
      const names = new Set(listed.map((f) => dir + f.name));
      missing.push(...inDir.filter((m) => !names.has(m.path)).map((m) => m.path));
    }
    if (missing.length) throw new Error(`not in storage yet, run with --videos <dir>:\n  ${missing.join('\n  ')}`);
  }
  const videoIds = new Map(
    media.length
      ? (
          await q(
            db
              .from('videos')
              .upsert(
                // duration_seconds only when just measured, so a run without --videos
                // keeps the stored one.
                media.map(({ file, path }) => ({
                  bucket: LOOP_BUCKET,
                  storage_path: path,
                  title: file.replace(/\.mp4$/i, ''),
                  ...(durations.has(path) ? { duration_seconds: durations.get(path) } : {}),
                })),
                { onConflict: 'bucket,storage_path' }
              )
              .select('id, storage_path')
          )
        ).map((v) => [v.storage_path, v.id])
      : []
  );

  // exercises
  const exerciseRows = exercisesList.map((e) => ({
    slug: e.slug,
    title: e.title,
    cues: e.cues,
    tutorial_summary: e.tutorial_summary,
    translations: e.translations,
    type_of_content: content.exerciseCategory.get(e.slug) ?? 'LOWER',
    demo_video_id: e.demo_video ? videoIds.get(loopPath(e.demo_video)) : null,
    tutorial_video_id: e.tutorial_video ? videoIds.get(tutorialPath(e.tutorial_video)) : null,
  }));
  const exerciseIds = new Map(
    (await q(db.from('exercises').upsert(exerciseRows, { onConflict: 'slug' }).select('id, slug'))).map((r) => [r.slug, r.id])
  );

  // workouts
  const workoutRows = [...content.workouts.values()].map((w) => ({
    slug: w.slug,
    title: w.title,
    subtitle: w.subtitle,
    description: w.description,
    minutes: w.minutes,
    type_of_content: w.type_of_content,
    translations: w.translations,
  }));
  const workoutIds = new Map(
    workoutRows.length
      ? (await q(db.from('workouts').upsert(workoutRows, { onConflict: 'slug' }).select('id, slug'))).map((r) => [r.slug, r.id])
      : []
  );

  // workout_exercises: replaced wholesale per workout (nothing user-owned points at them)
  if (workoutIds.size) {
    await q(db.from('workout_exercises').delete().in('workout_id', [...workoutIds.values()]));
    const rows = [...content.workouts.values()].flatMap((w) =>
      w.exercises.map((e) => ({
        workout_id: workoutIds.get(w.slug),
        exercise_id: exerciseIds.get(e.exercise),
        position: e.position,
        sets: e.sets,
        reps: e.reps,
        rest_seconds: e.rest_seconds,
        load: e.load,
        translations: e.translations,
      }))
    );
    if (rows.length) await q(db.from('workout_exercises').insert(rows));
  }

  // programs
  // Card and cover photos: content/images/<file> -> images bucket, programs/<file> (public CDN).
  const imageUrls = new Map();
  for (const file of new Set([...content.programs.values()].flatMap((p) => [p.image, p.cover]).filter(Boolean))) {
    const path = `programs/${file}`;
    await q(
      db.storage
        .from('images')
        .upload(path, readFileSync(join(CONTENT, 'images', file)), { contentType: 'image/jpeg', cacheControl: '86400', upsert: true })
    );
    imageUrls.set(file, db.storage.from('images').getPublicUrl(path).data.publicUrl);
  }
  const programRows = [...content.programs.values()].map(({ months, image, cover, ...p }) => ({
    ...p,
    image_url: image ? imageUrls.get(image) : null,
    cover_url: cover ? imageUrls.get(cover) : null,
  }));
  const programIds = new Map(
    (await q(db.from('programs').upsert(programRows, { onConflict: 'slug' }).select('id, slug'))).map((r) => [r.slug, r.id])
  );

  // months -> weeks -> days, per program
  for (const p of content.programs.values()) {
    const programId = programIds.get(p.slug);
    const slots = [...content.slots.entries()]
      .filter(([k]) => k.startsWith(`${p.slug}|`))
      .map(([k, workout]) => {
        const [, week, day] = k.split('|').map(Number);
        return { week, day, workout };
      });

    const monthPositions = [...new Set(slots.map((s) => Math.ceil(s.week / WEEKS_PER_MONTH)))].sort((a, b) => a - b);
    const months = monthPositions.length
      ? await q(
          db
            .from('program_months')
            .upsert(monthPositions.map((position) => ({ program_id: programId, position, title: `Mes ${position}` })), {
              onConflict: 'program_id,position',
            })
            .select('id, position')
        )
      : [];
    const monthId = new Map(months.map((m) => [m.position, m.id]));

    const weekNumbers = [...new Set(slots.map((s) => s.week))].sort((a, b) => a - b);
    const weekRows = weekNumbers.map((wk) => ({
      month_id: monthId.get(Math.ceil(wk / WEEKS_PER_MONTH)),
      position: ((wk - 1) % WEEKS_PER_MONTH) + 1,
      title: `Semana ${wk}`,
    }));
    const weeks = weekRows.length
      ? await q(db.from('program_weeks').upsert(weekRows, { onConflict: 'month_id,position' }).select('id, month_id, position'))
      : [];
    const weekId = new Map(weeks.map((w) => [`${w.month_id}|${w.position}`, w.id]));
    const weekIdOf = (wk) => weekId.get(`${monthId.get(Math.ceil(wk / WEEKS_PER_MONTH))}|${((wk - 1) % WEEKS_PER_MONTH) + 1}`);

    const dayRows = slots.map((s) => ({ week_id: weekIdOf(s.week), day_of_week: s.day, workout_id: workoutIds.get(s.workout) }));
    const days = dayRows.length
      ? await q(db.from('program_days').upsert(dayRows, { onConflict: 'week_id,day_of_week' }).select('id'))
      : [];

    // Remove structure the sheet no longer has (cascades to their progress rows).
    const keepDays = new Set(days.map((d) => d.id));
    const keepWeeks = new Set(weeks.map((w) => w.id));
    const keepMonths = new Set(months.map((m) => m.id));
    const existingMonths = await q(db.from('program_months').select('id').eq('program_id', programId));
    const existingWeeks = existingMonths.length
      ? await q(db.from('program_weeks').select('id').in('month_id', existingMonths.map((m) => m.id)))
      : [];
    const existingDays = existingWeeks.length
      ? await q(db.from('program_days').select('id').in('week_id', existingWeeks.map((w) => w.id)))
      : [];
    const staleDays = existingDays.map((d) => d.id).filter((id) => !keepDays.has(id));
    const staleWeeks = existingWeeks.map((w) => w.id).filter((id) => !keepWeeks.has(id));
    const staleMonths = existingMonths.map((m) => m.id).filter((id) => !keepMonths.has(id));
    if (staleDays.length) await q(db.from('program_days').delete().in('id', staleDays));
    if (staleWeeks.length) await q(db.from('program_weeks').delete().in('id', staleWeeks));
    if (staleMonths.length) await q(db.from('program_months').delete().in('id', staleMonths));
    if (staleDays.length) console.log(`  ${p.slug}: removed ${staleDays.length} day(s) no longer in the sheet`);
  }

  // Workouts generated for a program but no longer in the sheet.
  for (const p of content.programs.values()) {
    const existing = await q(db.from('workouts').select('id, slug').like('slug', `${p.slug}-w%`));
    const stale = existing.filter((w) => !content.workouts.has(w.slug)).map((w) => w.id);
    if (stale.length) await q(db.from('workouts').delete().in('id', stale));
  }

  if (prune) {
    const all = await q(db.from('programs').select('id, slug, title'));
    const stale = all.filter((p) => !content.programs.has(p.slug));
    for (const p of stale) console.log(`  pruning program "${p.title}" (${p.slug})`);
    if (stale.length) await q(db.from('programs').delete().in('id', stale.map((p) => p.id)));
  }
}

// ---- CLI --------------------------------------------------------------------------

async function main() {
  const args = new Set(process.argv.slice(2));
  const content = buildContent({
    programs: readSheet('programs.csv'),
    exercises: readSheet('exercises.csv'),
    schedule: readSheet('schedule.csv'),
  });

  for (const p of content.programs.values()) {
    const ws = [...content.workouts.values()].filter((w) => w.program === p.slug);
    const days = [...content.slots.keys()].filter((k) => k.startsWith(`${p.slug}|`)).length;
    console.log(`${p.slug}: ${p.months} month(s), ${days} training day(s) from ${ws.length} distinct session(s)`);
  }
  console.log(`${content.exercises.size} exercise(s)`);
  for (const w of content.warnings) console.warn(`warning  ${w}`);
  for (const e of content.errors) console.error(`error    ${e}`);
  if (content.errors.length) {
    console.error(`\n${content.errors.length} error(s); nothing was uploaded.`);
    process.exit(1);
  }
  if (!args.has('--apply')) {
    console.log('\nValid. Run with --apply to upload.');
    return;
  }
  const videosAt = process.argv.indexOf('--videos');
  const videosDir = videosAt > 0 ? process.argv[videosAt + 1] : null;
  if (videosAt > 0 && !videosDir) throw new Error('--videos needs a folder');
  await apply(content, { prune: args.has('--prune'), videosDir });
  console.log('\nUploaded.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e.message ?? e);
    process.exit(1);
  });
}
