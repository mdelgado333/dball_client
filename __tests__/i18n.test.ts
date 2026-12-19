// Every UI string exists in both languages with the same {{placeholders}}.
import es from '../i18n/locales/es.json';
import en from '../i18n/locales/en.json';

type Tree = { [key: string]: string | Tree };
const flatten = (tree: Tree, prefix = ''): Record<string, string> =>
  Object.fromEntries(
    Object.entries(tree).flatMap(([k, v]) => (typeof v === 'string' ? [[prefix + k, v]] : Object.entries(flatten(v, `${prefix}${k}.`))))
  );
const placeholders = (s: string) => (s.match(/\{\{\s*\w+\s*\}\}/g) ?? []).map((p) => p.replace(/\s/g, '')).sort();

const esKeys = flatten(es);
const enKeys = flatten(en);

it('has the same keys in es.json and en.json', () => {
  expect(Object.keys(enKeys).sort()).toEqual(Object.keys(esKeys).sort());
});

it.each(Object.keys(esKeys))('%s keeps its placeholders in English', (key) => {
  expect(placeholders(enKeys[key] ?? '')).toEqual(placeholders(esKeys[key]));
});
