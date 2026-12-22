// Explore filters (Figma · Explore V4): line (Academy / Vert) and format
// (Programas / Cursos) are one-of pairs; topics only show once a line is chosen;
// the banner only shows while nothing is filtered.
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import '../i18n';
import ExploreScreen from '../app/(tabs)/(explore)/index';
import { useContent } from '../context/Content';
import { useSession } from '../context/Session';
import type { Program } from '../lib/content';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('../context/Content', () => ({ useContent: jest.fn() }));
jest.mock('../context/Session', () => ({ useSession: jest.fn() }));

const program = (p: Partial<Program> & Pick<Program, 'id' | 'title' | 'line' | 'kind' | 'tags'>): Program => ({
  subtitle: '',
  category: '',
  summary: `${p.title} summary`,
  description: '',
  equipment: '',
  daysPerWeek: 4,
  priceOnce: '',
  featured: false,
  comingSoon: false,
  months: [],
  ...p,
});

const catalog = [
  program({ id: 'painkillers-home', title: 'Painkillers Home', line: 'vert', kind: 'program', tags: ['tren inferior', 'en casa'] }),
  program({ id: 'painkillers-gym', title: 'Painkillers Gym', line: 'vert', kind: 'program', tags: ['tren inferior', 'gimnasio'] }),
  program({ id: 'jump-bible', title: 'Jump Bible', line: 'vert', kind: 'course', comingSoon: true, tags: ['salto a dos pies'] }),
  program({ id: 'shooting-bible', title: 'Shooting Bible', line: 'academy', kind: 'course', comingSoon: true, tags: ['tiro'] }),
];

beforeEach(() => {
  jest.mocked(useContent).mockReturnValue({ programs: catalog, status: 'ready', reload: jest.fn() } as unknown as ReturnType<typeof useContent>);
  jest.mocked(useSession).mockReturnValue({ isSubscriber: false } as ReturnType<typeof useSession>);
});

const titles = () => catalog.filter((p) => screen.queryByText(p.title)).map((p) => p.id);

it('starts with every program, the banner and no topic chips', () => {
  render(<ExploreScreen />);
  expect(titles()).toEqual(['painkillers-home', 'painkillers-gym', 'jump-bible', 'shooting-bible']);
  expect(screen.getByText('Todos los programas')).toBeOnTheScreen();
  expect(screen.getByText('Desbloquea todo tu potencial')).toBeOnTheScreen();
  expect(screen.queryByText('tren inferior')).toBeNull();
});

it('shows a line with its own topics and hides the banner', () => {
  render(<ExploreScreen />);
  fireEvent.press(screen.getByRole('button', { name: 'Vert' }));
  expect(titles()).toEqual(['painkillers-home', 'painkillers-gym', 'jump-bible']);
  expect(screen.getByText('tren inferior')).toBeOnTheScreen();
  expect(screen.queryByText('tiro')).toBeNull();
  expect(screen.queryByText('Desbloquea todo tu potencial')).toBeNull();
});

it('tags a launched course as a course', () => {
  jest.mocked(useContent).mockReturnValue({ programs: [{ ...catalog[2], comingSoon: false }], status: 'ready', reload: jest.fn() } as unknown as ReturnType<typeof useContent>);
  render(<ExploreScreen />);
  expect(screen.getByText('CURSO')).toBeOnTheScreen();
});

it('tags an available program with its place and format, and a coming-soon one with neither', () => {
  jest.mocked(useContent).mockReturnValue({ programs: [{ ...catalog[0], badge: 'HOME' }, { ...catalog[3], badge: 'GYM' }], status: 'ready', reload: jest.fn() } as unknown as ReturnType<typeof useContent>);
  render(<ExploreScreen />);
  expect(screen.getByText('HOME')).toBeOnTheScreen();
  expect(screen.getAllByText('PROGRAMA')).toHaveLength(1);
  expect(screen.queryByText('GYM')).toBeNull();
  expect(screen.queryByText('CURSO')).toBeNull();
  expect(screen.getByText('PRÓXIMAMENTE')).toBeOnTheScreen();
});

it('lists what is out, then the banner, then what is coming soon', () => {
  render(<ExploreScreen />);
  const text = JSON.stringify(screen.toJSON());
  const at = (s: string) => text.indexOf(s);
  expect(at('Painkillers Gym')).toBeLessThan(at('Desbloquea todo tu potencial'));
  expect(at('Desbloquea todo tu potencial')).toBeLessThan(at('Próximamente en DBALL'));
  expect(at('Próximamente en DBALL')).toBeLessThan(at('Jump Bible'));
});

it('hides the banner from subscribers', () => {
  jest.mocked(useSession).mockReturnValue({ isSubscriber: true } as ReturnType<typeof useSession>);
  render(<ExploreScreen />);
  expect(screen.queryByText('Desbloquea todo tu potencial')).toBeNull();
  expect(titles()).toEqual(['painkillers-home', 'painkillers-gym', 'jump-bible', 'shooting-bible']);
});

it('swaps lines instead of combining them, and clears on a second tap', () => {
  render(<ExploreScreen />);
  fireEvent.press(screen.getByRole('button', { name: 'Vert' }));
  fireEvent.press(screen.getByRole('button', { name: 'Academy' }));
  expect(titles()).toEqual(['shooting-bible']);
  expect(screen.getByText('tiro')).toBeOnTheScreen();
  fireEvent.press(screen.getByRole('button', { name: 'Academy' }));
  expect(titles()).toHaveLength(4);
  expect(screen.queryByText('tiro')).toBeNull();
});

it('combines a line with a format and titles the section after both', () => {
  render(<ExploreScreen />);
  fireEvent.press(screen.getByRole('button', { name: 'Vert' }));
  fireEvent.press(screen.getByRole('button', { name: 'Cursos' }));
  expect(titles()).toEqual(['jump-bible']);
  expect(screen.queryByText('Cursos de Vert')).toBeNull(); // nothing out yet: only the coming-soon section
  expect(screen.getByText('Próximamente en DBALL')).toBeOnTheScreen();
  expect(screen.queryByText('CURSO')).toBeNull(); // coming soon: only that tag
  fireEvent.press(screen.getByRole('button', { name: 'Programas' }));
  expect(titles()).toEqual(['painkillers-home', 'painkillers-gym']);
});

it('filters a format alone without topic chips', () => {
  render(<ExploreScreen />);
  fireEvent.press(screen.getByRole('button', { name: 'Cursos' }));
  expect(titles()).toEqual(['jump-bible', 'shooting-bible']);
  expect(screen.queryByText('salto a dos pies')).toBeNull();
});

it('narrows by topic within the line, so home users only see home programs', () => {
  render(<ExploreScreen />);
  fireEvent.press(screen.getByRole('button', { name: 'Vert' }));
  fireEvent.press(screen.getByText('en casa'));
  expect(titles()).toEqual(['painkillers-home']);
});

it('drops the topic when switching line', () => {
  render(<ExploreScreen />);
  fireEvent.press(screen.getByRole('button', { name: 'Vert' }));
  fireEvent.press(screen.getByText('en casa'));
  fireEvent.press(screen.getByRole('button', { name: 'Academy' }));
  fireEvent.press(screen.getByRole('button', { name: 'Vert' }));
  expect(titles()).toEqual(['painkillers-home', 'painkillers-gym', 'jump-bible']);
});
