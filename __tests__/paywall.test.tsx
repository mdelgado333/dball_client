// Paywall: plan choice, purchase, cancel, error, restore, double taps.
import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import '../i18n';
import PaywallModal from '../app/modal';
import { useSession } from '../context/Session';
import { usePurchases } from '../context/Purchases';

jest.mock('expo-router', () => ({ router: { back: jest.fn() }, useLocalSearchParams: () => ({}) }));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('../context/Session', () => ({ useSession: jest.fn() }));
jest.mock('../context/Purchases', () => ({ usePurchases: jest.fn() }));

const subscribe = jest.fn();
const restore = jest.fn();

function setup(prices: Record<string, string> = {}) {
  (useSession as jest.Mock).mockReturnValue({ subscribe, restore });
  (usePurchases as jest.Mock).mockReturnValue({ priceFor: (plan: string) => prices[plan] });
  render(<PaywallModal />);
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

it('shows the three plans with the Figma prices before the store loads', () => {
  setup();
  expect(screen.getByText('9,90 €/mes')).toBeOnTheScreen();
  expect(screen.getByText('19,90 € cada 3 meses')).toBeOnTheScreen();
  expect(screen.getByText('59,90 € al año')).toBeOnTheScreen();
});

it('shows the store prices once they load', () => {
  setup({ monthly: '9,99 €', annual: '59,99 €' });
  expect(screen.getByText('9,99 €/mes')).toBeOnTheScreen();
  expect(screen.getByText('59,99 € al año')).toBeOnTheScreen();
  expect(screen.getByText('19,90 € cada 3 meses')).toBeOnTheScreen(); // not loaded -> fallback
});

it('subscribes to monthly by default', async () => {
  subscribe.mockResolvedValue('purchased');
  setup();
  await act(() => fireEvent.press(screen.getByText('Suscribirse')));
  expect(subscribe).toHaveBeenCalledWith('monthly');
});

it('subscribes to the plan the user picked and closes', async () => {
  subscribe.mockResolvedValue('purchased');
  setup();
  fireEvent.press(screen.getByText('Anual'));
  await act(() => fireEvent.press(screen.getByText('Suscribirse')));
  expect(subscribe).toHaveBeenCalledWith('annual');
  expect(router.back).toHaveBeenCalledTimes(1);
});

it('stays open, without an error, when the user cancels Apple\'s sheet', async () => {
  subscribe.mockResolvedValue('cancelled');
  setup();
  await act(() => fireEvent.press(screen.getByText('Suscribirse')));
  expect(router.back).not.toHaveBeenCalled();
  expect(Alert.alert).not.toHaveBeenCalled();
  expect(screen.getByText('Suscribirse')).toBeOnTheScreen(); // button usable again
});

it('shows an error and stays open when the purchase fails', async () => {
  subscribe.mockRejectedValue(new Error('store down'));
  setup();
  await act(() => fireEvent.press(screen.getByText('Suscribirse')));
  expect(Alert.alert).toHaveBeenCalledWith('No se pudo completar la compra', 'Inténtalo de nuevo en unos minutos.');
  expect(router.back).not.toHaveBeenCalled();
});

it('ignores a second tap while a purchase is running', async () => {
  let resolve!: (v: string) => void;
  subscribe.mockReturnValue(new Promise((r) => (resolve = r)));
  setup();
  fireEvent.press(screen.getByText('Suscribirse'));
  expect(screen.getByText('Cargando...')).toBeOnTheScreen();
  fireEvent.press(screen.getByText('Cargando...'));
  expect(subscribe).toHaveBeenCalledTimes(1);
  await act(async () => resolve('purchased'));
  expect(router.back).toHaveBeenCalledTimes(1);
});

it('restores purchases and closes', async () => {
  restore.mockResolvedValue(undefined);
  setup();
  await act(() => fireEvent.press(screen.getByText('Restaurar compra')));
  expect(restore).toHaveBeenCalledTimes(1);
  expect(router.back).toHaveBeenCalledTimes(1);
});

it('closes with "No me interesa"', () => {
  setup();
  fireEvent.press(screen.getByText('No me interesa'));
  expect(router.back).toHaveBeenCalledTimes(1);
  expect(subscribe).not.toHaveBeenCalled();
});
