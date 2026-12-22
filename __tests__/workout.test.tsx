// Workout player: exercise -> rest -> next set -> ... -> Día completado.
import React from 'react';
import { Vibration } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import '../i18n';
import WorkoutScreen from '../app/workout/[dayId]';
import { useSession } from '../context/Session';
import { useContent } from '../context/Content';
import { findDay } from '../lib/__fixtures__/catalog';
import { formatClock } from '../components/workout';
import { setUnits } from '../lib/units';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() },
  useLocalSearchParams: jest.fn(),
}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('../context/Session', () => ({ useSession: jest.fn() }));
jest.mock('../context/Content', () => ({ useContent: jest.fn() }));

const DAY_ID = 'painkillers-w1-d1';
const { day } = findDay(DAY_ID)!;
const first = day.exercises[0];
const totalSets = day.exercises.reduce((n, e) => n + e.sets, 0);

const completeDay = jest.fn();
function setup({ access = true, exercise }: { access?: boolean; exercise?: string } = {}) {
  (useLocalSearchParams as jest.Mock).mockReturnValue({ dayId: DAY_ID, exercise });
  (useContent as jest.Mock).mockReturnValue({ findDay, status: 'ready' });
  (useSession as jest.Mock).mockReturnValue({ completed: new Set(), completeDay, hasAccess: () => access });
  render(<WorkoutScreen />);
}

/** Finish every set of every exercise, skipping rests. */
function finishWorkout() {
  for (let guard = 0; guard < 200 && !screen.queryByText(/completado/); guard++) {
    const skip = screen.queryByText('Saltar descanso');
    fireEvent.press(skip ?? screen.getByText(/^Serie \d+ hecha$|^Siguiente ejercicio$/));
  }
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
});
afterEach(() => jest.useRealTimers());

it('starts on the first exercise, set 1', () => {
  setup();
  expect(screen.getByText(first.title)).toBeOnTheScreen();
  expect(screen.getByText(`EJERCICIO 1 DE ${day.exercises.length}`)).toBeOnTheScreen();
  expect(screen.getByText('Serie 1 hecha')).toBeOnTheScreen();
});

it('opens at the exercise passed in the route', () => {
  setup({ exercise: '1' });
  expect(screen.getByText(day.exercises[1].title)).toBeOnTheScreen();
});

describe('rest between sets', () => {
  const restSeconds = first.restSeconds;
  if (!restSeconds) throw new Error('Test data: first exercise needs a rest');

  it('counts down, vibrates at zero and returns to the next set', () => {
    setup();
    fireEvent.press(screen.getByText('Serie 1 hecha'));
    expect(screen.getByText('DESCANSO')).toBeOnTheScreen();
    expect(screen.getByText(formatClock(restSeconds))).toBeOnTheScreen();

    act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByText(formatClock(restSeconds - 1))).toBeOnTheScreen();
    expect(Vibration.vibrate).not.toHaveBeenCalled();

    for (let i = 0; i < restSeconds; i++) act(() => jest.advanceTimersByTime(1000));
    expect(Vibration.vibrate).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Serie 2 hecha')).toBeOnTheScreen();
  });

  it('adds 15 s with "+15 s"', () => {
    setup();
    fireEvent.press(screen.getByText('Serie 1 hecha'));
    fireEvent.press(screen.getByText('+15 s'));
    expect(screen.getByText(formatClock(restSeconds + 15))).toBeOnTheScreen();
  });

  it('can be skipped', () => {
    setup();
    fireEvent.press(screen.getByText('Serie 1 hecha'));
    fireEvent.press(screen.getByText('Saltar descanso'));
    expect(screen.getByText('Serie 2 hecha')).toBeOnTheScreen();
    expect(Vibration.vibrate).not.toHaveBeenCalled();
  });
});

it('moves to the next exercise after its last set', () => {
  setup();
  for (let s = 1; s <= first.sets; s++) {
    fireEvent.press(screen.getByText(`Serie ${s} hecha`));
    const skip = screen.queryByText('Saltar descanso');
    if (skip) fireEvent.press(skip);
  }
  expect(screen.getByText(day.exercises[1].title)).toBeOnTheScreen();
  expect(screen.getByText('Serie 1 hecha')).toBeOnTheScreen();
});

describe('Día completado', () => {
  it('saves the day and shows the summary', () => {
    setup();
    finishWorkout();
    expect(screen.getByText(`¡Día ${day.dayNumber} completado!`)).toBeOnTheScreen();
    expect(completeDay).toHaveBeenCalledWith(DAY_ID, expect.any(Number));
    expect(completeDay).toHaveBeenCalledTimes(1);
    expect(screen.getByText(String(totalSets))).toBeOnTheScreen();
  });

  it('offers the next day to users with access', () => {
    setup({ access: true });
    finishWorkout();
    expect(screen.getByText('SIGUIENTE')).toBeOnTheScreen();
  });

  it('hides the next day from free users', () => {
    setup({ access: false });
    finishWorkout();
    expect(screen.queryByText('SIGUIENTE')).not.toBeOnTheScreen();
  });

  it('goes back to the program', () => {
    setup();
    finishWorkout();
    fireEvent.press(screen.getByText('Volver al programa'));
    expect(router.dismissTo).toHaveBeenCalledWith('/program/painkillers');
  });
});

it('shows not found for an unknown day', () => {
  (useLocalSearchParams as jest.Mock).mockReturnValue({ dayId: 'nope' });
  (useContent as jest.Mock).mockReturnValue({ findDay, status: 'ready' });
  (useSession as jest.Mock).mockReturnValue({ completed: new Set(), completeDay, hasAccess: () => true });
  render(<WorkoutScreen />);
  expect(screen.getByText('¡No encontrado!')).toBeOnTheScreen();
});

it('waits for the catalog instead of saying not found while it loads', () => {
  (useLocalSearchParams as jest.Mock).mockReturnValue({ dayId: DAY_ID });
  (useContent as jest.Mock).mockReturnValue({ findDay: () => undefined, status: 'loading' });
  (useSession as jest.Mock).mockReturnValue({ completed: new Set(), completeDay, hasAccess: () => true });
  render(<WorkoutScreen />);
  expect(screen.queryByText('¡No encontrado!')).toBeNull();
});

it('shows "Sesión en preparación" for a day without exercises instead of crashing', () => {
  const found = findDay(DAY_ID)!;
  (useLocalSearchParams as jest.Mock).mockReturnValue({ dayId: DAY_ID });
  (useContent as jest.Mock).mockReturnValue({ findDay: () => ({ ...found, day: { ...found.day, exercises: [] } }), status: 'ready' });
  (useSession as jest.Mock).mockReturnValue({ completed: new Set(), completeDay, hasAccess: () => true });
  render(<WorkoutScreen />);
  expect(screen.getByText('Sesión en preparación')).toBeOnTheScreen();
});

it('shows the load in the player, converted to the chosen units', () => {
  const found = findDay(DAY_ID)!;
  const withLoad = { ...found, day: { ...found.day, exercises: [{ ...found.day.exercises[0], load: 'Cajón de 40 cm' }] } };
  (useLocalSearchParams as jest.Mock).mockReturnValue({ dayId: DAY_ID });
  (useContent as jest.Mock).mockReturnValue({ findDay: () => withLoad, status: 'ready' });
  (useSession as jest.Mock).mockReturnValue({ completed: new Set(), completeDay, hasAccess: () => true });
  render(<WorkoutScreen />);
  expect(screen.getByText('Cajón de 40 cm')).toBeOnTheScreen();
  act(() => setUnits('imperial'));
  expect(screen.getByText('Cajón de 16 in')).toBeOnTheScreen();
  act(() => setUnits('metric'));
});

it('hides the sets × reps line for an exercise without reps (isometrics)', () => {
  const found = findDay(DAY_ID)!;
  const iso = { ...found, day: { ...found.day, exercises: [{ ...found.day.exercises[0], sets: 1, reps: '', restSeconds: 0, load: 'Progresión: de puntillas' }] } };
  (useLocalSearchParams as jest.Mock).mockReturnValue({ dayId: DAY_ID });
  (useContent as jest.Mock).mockReturnValue({ findDay: () => iso, status: 'ready' });
  (useSession as jest.Mock).mockReturnValue({ completed: new Set(), completeDay, hasAccess: () => true });
  render(<WorkoutScreen />);
  expect(screen.queryByText(/series ×/)).toBeNull();
  expect(screen.getByText('Progresión: de puntillas')).toBeOnTheScreen();
});

it('loops the exercise demo when it has one', async () => {
  const found = findDay(DAY_ID)!;
  const withLoop = { ...found, day: { ...found.day, exercises: [{ ...found.day.exercises[0], loopUrl: 'https://cdn.test/exercise-loops/06b-pin-half-split.mp4' }] } };
  (useLocalSearchParams as jest.Mock).mockReturnValue({ dayId: DAY_ID });
  (useContent as jest.Mock).mockReturnValue({ findDay: () => withLoop, status: 'ready' });
  (useSession as jest.Mock).mockReturnValue({ completed: new Set(), completeDay, hasAccess: () => true });
  render(<WorkoutScreen />);
  await act(async () => {});
  expect(screen.getByTestId('exercise-loop')).toBeOnTheScreen();
});

it('offers the tutorial only when the exercise has one', async () => {
  const found = findDay(DAY_ID)!;
  const [first] = found.day.exercises;
  const render_ = (exercise: typeof first) => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ dayId: DAY_ID });
    (useContent as jest.Mock).mockReturnValue({ findDay: () => ({ ...found, day: { ...found.day, exercises: [exercise] } }), status: 'ready' });
    (useSession as jest.Mock).mockReturnValue({ completed: new Set(), completeDay, hasAccess: () => true });
    return render(<WorkoutScreen />);
  };
  const noTutorial = render_({ ...first, tutorialUrl: undefined, tutorialLength: '2:40' });
  expect(screen.queryByText(/Ver tutorial/)).toBeNull();
  noTutorial.unmount();
  render_({ ...first, tutorialUrl: 'https://cdn.test/exercise-tutorials/a.mp4', tutorialLength: '2:40' });
  expect(screen.getByText('Ver tutorial · 2:40')).toBeOnTheScreen();
});

it('keeps the placeholder for an exercise without a demo', async () => {
  setup();
  await act(async () => {});
  expect(screen.queryByTestId('exercise-loop')).toBeNull();
});
