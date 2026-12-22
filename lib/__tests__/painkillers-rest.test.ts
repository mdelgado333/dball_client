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

  it('strength and jumps: rest follows the sets × reps scheme', () => {
    const dynamic = painkillers.filter((r) => !r.exercise.includes('isometric'));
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
});
