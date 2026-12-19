// Explore program card: available vs coming-soon (Figma "Program card", layout=grid).
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ProgramGridCard } from '../components/ui';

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
