// Ajustes: account deletion (required by Apple) — confirm, delete, error, hidden when signed out.
import React from 'react';
import { Alert, AlertButton } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import '../i18n';
import SettingsScreen from '../app/settings';
import AuthService from '../services/auth.service';
import { useAccount } from '../lib/useAccount';

jest.mock('expo-router', () => ({ router: { replace: jest.fn(), back: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('../services/auth.service', () => ({ __esModule: true, default: { deleteAccount: jest.fn(), logout: jest.fn() } }));
jest.mock('../lib/useAccount', () => ({ useAccount: jest.fn() }));
jest.mock('../context/MockSession', () => ({
  useMockSession: () => ({ isSubscriber: false, setSubscriber: jest.fn(), resetProgress: jest.fn() }),
}));

const deleteAccount = AuthService.deleteAccount as jest.Mock;
const account = { name: 'Ana', email: 'ana@example.com', initials: 'A', memberSince: 'enero de 2026' };

function setup(signedIn = true) {
  (useAccount as jest.Mock).mockReturnValue({ ...account, signedIn });
  render(<SettingsScreen />);
}

/** Taps "Eliminar cuenta" and then the given button of the confirmation alert. */
async function tapDeleteThen(button: 'Eliminar' | 'Cancelar') {
  fireEvent.press(screen.getByText('Eliminar cuenta'));
  const [title, , buttons] = (Alert.alert as jest.Mock).mock.calls[0] as [string, string, AlertButton[]];
  expect(title).toBe('¿Eliminar tu cuenta?');
  await act(async () => buttons.find((b) => b.text === button)?.onPress?.());
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

it('asks for confirmation and warns that the subscription is not cancelled', () => {
  setup();
  fireEvent.press(screen.getByText('Eliminar cuenta'));
  const [, text] = (Alert.alert as jest.Mock).mock.calls[0];
  expect(text).toMatch(/no la cancela/);
  expect(deleteAccount).not.toHaveBeenCalled();
});

it('does nothing when cancelled', async () => {
  setup();
  await tapDeleteThen('Cancelar');
  expect(deleteAccount).not.toHaveBeenCalled();
  expect(router.replace).not.toHaveBeenCalled();
});

it('deletes the account and returns to the start', async () => {
  deleteAccount.mockResolvedValue(undefined);
  setup();
  await tapDeleteThen('Eliminar');
  expect(deleteAccount).toHaveBeenCalledTimes(1);
  expect(Alert.alert).toHaveBeenLastCalledWith('Tu cuenta se ha eliminado.');
  expect(router.replace).toHaveBeenCalledWith('/');
});

it('shows an error and stays when deletion fails', async () => {
  deleteAccount.mockRejectedValue(new Error('network'));
  setup();
  await tapDeleteThen('Eliminar');
  expect(Alert.alert).toHaveBeenLastCalledWith('No se pudo eliminar la cuenta. Inténtalo de nuevo en unos minutos.');
  expect(router.replace).not.toHaveBeenCalled();
  expect(screen.getByText('Eliminar cuenta')).toBeOnTheScreen();
});

it('is hidden without a signed-in account', () => {
  setup(false);
  expect(screen.queryByText('Eliminar cuenta')).not.toBeOnTheScreen();
});
