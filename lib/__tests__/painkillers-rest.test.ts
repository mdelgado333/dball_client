// Painkillers rest rule (content/schedule.csv): the rest between sets follows the
// sets × reps scheme, for strength and jumps alike. 2×20 → 2', 3×12 → 3', 4×8 → 4', 5×5 → 5'.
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

const RULE: Record<string, string> = { '2x20': '120', '3x12': '180', '4x8': '240', '5x5': '300' };

const [header, ...lines] = parseCsv(readFileSync(join(__dirname, '../../content/schedule.csv'), 'utf8'));
const col = (name: string) => header.indexOf(name);
const painkillers = lines
  .filter((r) => r[col('program_id')].startsWith('painkillers'))
  .map((r) => ({ program: r[col('program_id')], exercise: r[col('exercise_id')], sets: r[col('sets')], reps: r[col('reps')], rest: r[col('rest_seconds')] }));

describe('Painkillers rest between sets', () => {
  it('covers both programs', () => {
    expect(new Set(painkillers.map((r) => r.program))).toEqual(new Set(['painkillers-home', 'painkillers-gym']));
  });

  it('matches the sets × reps scheme', () => {
    const withSets = painkillers.filter((r) => r.sets);
    expect(withSets.length).toBeGreaterThan(0);
    for (const r of withSets) expect({ ...r, rest: RULE[`${r.sets}x${r.reps}`] }).toEqual(r);
  });
});
