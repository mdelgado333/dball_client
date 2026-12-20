// Explore program card: available vs coming-soon (Figma "Program card", layout=grid).
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { PhotoHero, ProgramGridCard, cardSummaryLines } from '../components/ui';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

it('opens an available program and shows its badge', () => {
  const onPress = jest.fn();
  render(<ProgramGridCard title="Painkillers" summary="Sin dolor" width={171} badge="HOME" onPress={onPress} />);
  expect(screen.getByText('HOME')).toBeOnTheScreen();
  fireEvent.press(screen.getByText('Painkillers'));
  expect(onPress).toHaveBeenCalled();
});

it('shows a coming-soon program with its tag and hint but never opens it', () => {
  const onPress = jest.fn();
  render(
    <ProgramGridCard
      title="Day One"
      summary="Prepara tus tendones"
      width={171}
      badge="GYM"
      comingSoonLabel="PRÓXIMAMENTE"
      launchHint="Disponible en enero"
      onPress={onPress}
    />
  );
  expect(screen.getByText('PRÓXIMAMENTE')).toBeOnTheScreen();
  expect(screen.queryByText('GYM')).toBeNull();
  expect(screen.getByText('Disponible en enero')).toBeOnTheScreen();
  fireEvent.press(screen.getByText('Day One'));
  expect(onPress).not.toHaveBeenCalled();
});

it('fits more summary lines on bigger cards', () => {
  expect(cardSummaryLines(164)).toBe(2); // iPhone SE / mini
  expect(cardSummaryLines(171)).toBe(2); // Figma, iPhone 16
  expect(cardSummaryLines(197)).toBe(3); // iPhone 16 Pro Max
  expect(cardSummaryLines(171, true)).toBe(1); // coming soon with a launch hint
  expect(cardSummaryLines(197, true)).toBe(2);
});

it('uses the short summary on small cards and the long one on big cards', () => {
  const long = 'Acaba con el dolor articular que te deja fuera de la pista.';
  const short = 'Adiós al dolor articular, entrenando en casa.';
  const { rerender } = render(<ProgramGridCard title="Painkillers" summary={long} summaryShort={short} width={171} />);
  expect(screen.getByText(short)).toBeOnTheScreen();
  rerender(<ProgramGridCard title="Painkillers" summary={long} summaryShort={short} width={197} />);
  expect(screen.getByText(long)).toBeOnTheScreen();
});

it('shows the program photo instead of the placeholder when there is one', () => {
  render(<ProgramGridCard title="Painkillers" summary="Sin dolor" width={171} imageUrl="https://cdn.test/programs/painkillers-card.jpg" />);
  expect(screen.getByTestId('program-card-image').props.source).toEqual({ uri: 'https://cdn.test/programs/painkillers-card.jpg' });
});

it('shows the program cover photo at the top of the program', () => {
  render(<PhotoHero imageUrl="https://cdn.test/programs/painkillers-card.jpg" />);
  expect(screen.getByTestId('photo-hero').props.source).toEqual({ uri: 'https://cdn.test/programs/painkillers-card.jpg' });
});
