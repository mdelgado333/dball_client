// Painkillers rest rule (content/schedule.csv): the rest between sets follows the
// sets × reps scheme, for strength and jumps alike. 2×20 → 2', 3×12 → 3', 4×8 → 4', 5×5 → 5'.
// Unilateral sets ("por pierna": both legs back to back) rest one minute more.
import { readFileSync } from 'fs';
import { join } from 'path';

/** Minimal CSV parser: commas, double-quoted fields with "" escapes. */
function parseCsv(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      out.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    out.push(row);
  }
  return out.filter((r) => r.some(Boolean));
}

const RULE: Record<string, number> = { '2x20': 120, '3x12': 180, '4x8': 240, '5x5': 300 };
const PER_LEG = ' por pierna';
/** "20 reps por pierna" -> { amount: "20", perLeg: true } */
const split = (reps: string) => {
  const perLeg = reps.endsWith(PER_LEG);
  return { amount: (perLeg ? reps.slice(0, -PER_LEG.length) : reps).replace(/ reps$/, ''), perLeg };
};
const extra = (reps: string) => (split(reps).perLeg ? 60 : 0);
const JUMP = /^salto-/;
const BIG3 = ['curl-up-mcgill', 'plancha-lateral', 'bird-dog'];

const [header, ...lines] = parseCsv(readFileSync(join(__dirname, '../../content/schedule.csv'), 'utf8'));
const col = (name: string) => header.indexOf(name);
const painkillers = lines
  .filter((r) => r[col('program_id')].startsWith('painkillers'))
  .map((r) => ({ program: r[col('program_id')], exercise: r[col('exercise_id')], sets: r[col('sets')], reps: r[col('reps')], rest: r[col('rest_seconds')] }));

describe('Painkillers rest between sets', () => {
  it('covers both programs', () => {
    expect(new Set(painkillers.map((r) => r.program))).toEqual(new Set(['painkillers-home', 'painkillers-gym']));
  });

  it('gives every exercise sets and a rest', () => {
    for (const r of painkillers) expect(r.sets && r.reps && r.rest ? r : { ...r, missing: true }).toEqual(r);
  });

  it('strength and drops: rest follows the sets × reps scheme', () => {
    const dynamic = painkillers.filter((r) => !r.exercise.includes('isometric') && !JUMP.test(r.exercise) && !BIG3.includes(r.exercise));
    expect(dynamic.length).toBe(96);
    for (const r of dynamic) expect({ ...r, rest: String(RULE[`${r.sets}x${split(r.reps).amount}`] + extra(r.reps)) }).toEqual(r);
  });

  // Isometrics: many short holds to few long ones each month; rest climbs 1' → 4'.
  it('isometrics: 6×20 s, 5×30 s, 4×45 s, 3×60 s with 1\'–4\' rest, by week of the month', () => {
    const WAVE = [
      { sets: '6', reps: '20 s', rest: 60 },
      { sets: '5', reps: '30 s', rest: 120 },
      { sets: '4', reps: '45 s', rest: 180 },
      { sets: '3', reps: '60 s', rest: 240 },
    ];
    const iso = lines
      .filter((r) => r[col('program_id')].startsWith('painkillers') && r[col('exercise_id')].includes('isometric'))
      .map((r) => ({ week: Number(r[col('weeks')]), sets: r[col('sets')], reps: r[col('reps')], rest: r[col('rest_seconds')] }));
    expect(iso.length).toBe(64);
    for (const r of iso) {
      const w = WAVE[(r.week - 1) % 4];
      expect({ ...r, reps: split(r.reps).amount }).toEqual({ week: r.week, sets: w.sets, reps: w.reps, rest: String(w.rest + extra(r.reps)) });
    }
  });

  // One exercise (and video) per isometric variant: bilateral normal → on your toes from
  // month 3; unilateral normal → knee forward (month 2) → heel up (months 3–4). Gym uses
  // the weighted twin of each and a load note; Home has no load.
  it('isometrics: the variant of each month, weighted in Gym', () => {
    const SQUAT = ['', '', '-puntillas', '-puntillas'];
    const SPLIT = ['', '-rodilla-delante', '-talon', '-talon'];
    const iso = lines
      .filter((r) => r[col('program_id')].startsWith('painkillers') && r[col('exercise_id')].includes('isometric'))
      .map((r) => ({ program: r[col('program_id')], week: Number(r[col('weeks')]), day: r[col('day')], exercise: r[col('exercise_id')], load: r[col('load')], load_en: r[col('load_en')] }));
    for (const r of iso) {
      const month = Math.floor((r.week - 1) / 4);
      const gym = r.program === 'painkillers-gym';
      const base = r.day === '1' ? `sentadilla-cuarta-isometrica${SQUAT[month]}` : `split-isometrico${SPLIT[month]}`;
      expect(r).toEqual({
        ...r,
        exercise: base + (gym ? '-peso' : ''),
        load: gym ? 'Un peso que aguantes todo el tiempo sin dolor articular' : '',
        load_en: gym ? 'A weight you can hold the whole time without joint pain' : '',
      });
    }
  });

  it('unilateral day: every strength, drop, isometric and jump set is per leg', () => {
    const day2 = lines
      .filter((r) => r[col('program_id')].startsWith('painkillers') && r[col('day')] === '2' && !BIG3.includes(r[col('exercise_id')]))
      .map((r) => ({ program: r[col('program_id')], week: r[col('weeks')], exercise: r[col('exercise_id')], reps: r[col('reps')], reps_en: r[col('reps_en')] }));
    expect(day2.length).toBe(112);
    for (const r of day2) {
      expect([r, r.reps.endsWith(PER_LEG)]).toEqual([r, true]);
      expect([r, r.reps_en.endsWith(' per leg')]).toEqual([r, true]);
    }
  });

  // Jumps at the end of every session: one variant per month, one more single-jump set per week.
  // Standing jumps rest 1', approach jumps 2'; single-leg days +1' like the other per-leg sets.
  it('jumps: variant by month, 2–5 sets of 1 jump by week, 1\' or 2\' rest', () => {
    const VARIANT = ['salto-parado-sin-brazos', 'salto-parado-con-brazos', 'salto-penultimo-paso', 'salto-carrera'];
    const jumps = lines
      .filter((r) => r[col('program_id')].startsWith('painkillers') && JUMP.test(r[col('exercise_id')]))
      .map((r) => ({ week: Number(r[col('weeks')]), day: r[col('day')], exercise: r[col('exercise_id')], sets: r[col('sets')], reps: r[col('reps')], rest: r[col('rest_seconds')] }));
    expect(jumps.length).toBe(64);
    for (const r of jumps) {
      const month = Math.floor((r.week - 1) / 4);
      const single = r.day === '2';
      expect(r).toEqual({
        ...r,
        exercise: VARIANT[month] + (single ? '-1-pie' : ''),
        sets: String(((r.week - 1) % 4) + 2),
        reps: single ? '1 salto por pierna' : '1 salto',
        rest: String((month < 2 ? 60 : 120) + (single ? 60 : 0)),
      });
    }
  });

  // McGill Big 3 closes every session: sets go up by month (1–4), 10 s holds by week (3–6).
  it('McGill Big 3: month sets × week holds of 10 s, 30 s rest, after the jump', () => {
    const big3 = lines
      .filter((r) => r[col('program_id')].startsWith('painkillers') && BIG3.includes(r[col('exercise_id')]))
      .map((r) => ({ week: Number(r[col('weeks')]), exercise: r[col('exercise_id')], sets: r[col('sets')], reps: r[col('reps')], rest: r[col('rest_seconds')] }));
    expect(big3.length).toBe(192);
    for (const r of big3) {
      const holds = `${((r.week - 1) % 4) + 3} aguantes de 10 s${r.exercise === 'curl-up-mcgill' ? '' : ' por lado'}`;
      expect(r).toEqual({ ...r, sets: String(Math.floor((r.week - 1) / 4) + 1), reps: holds, rest: '30' });
    }
    // Order inside each session: ..., jump, curl-up, side plank, bird dog (last).
    const sessions = new Map<string, string[]>();
    for (const r of lines.filter((l) => l[col('program_id')].startsWith('painkillers'))) {
      const key = `${r[col('program_id')]}/${r[col('weeks')]}/${r[col('day')]}`;
      sessions.set(key, [...(sessions.get(key) ?? []), r[col('exercise_id')]]);
    }
    for (const [key, ids] of sessions) expect([key, ids.slice(-4).map((id) => (JUMP.test(id) ? 'salto' : id))]).toEqual([key, ['salto', ...BIG3]]);
  });
});
