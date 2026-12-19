// Legal footer on every subscription screen (Apple guideline 3.1.2).
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import '../i18n';
import { PurchaseTerms } from '../components/PurchaseTerms';
import { APPLE_EULA_URL, PRIVACY_URL, TERMS_URL, openLegal } from '../lib/legal';

jest.mock('../lib/legal', () => ({
  ...jest.requireActual('../lib/legal'),
  openLegal: jest.fn(),
}));

beforeEach(() => jest.clearAllMocks());

it('shows the auto-renewal terms and opens each legal page', () => {
  render(<PurchaseTerms />);
  expect(screen.getByText(/se renueva automáticamente/)).toBeTruthy();

  fireEvent.press(screen.getByText('Términos'));
  fireEvent.press(screen.getByText('Privacidad'));
  fireEvent.press(screen.getByText('EULA'));
  expect((openLegal as jest.Mock).mock.calls.map(([url]) => url)).toEqual([TERMS_URL, PRIVACY_URL, APPLE_EULA_URL]);
});

it('offers restore only when the screen handles it', () => {
  const onRestore = jest.fn();
  const { rerender } = render(<PurchaseTerms />);
  expect(screen.queryByText('Restaurar compra')).toBeNull();

  rerender(<PurchaseTerms onRestore={onRestore} />);
  fireEvent.press(screen.getByText('Restaurar compra'));
  expect(onRestore).toHaveBeenCalledTimes(1);
});
