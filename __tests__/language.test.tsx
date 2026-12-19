// Ajustes → Idioma: segmented control, instant switch, saved on the device.
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import i18n, { currentLanguage, getLocale, setLanguage } from '../i18n';
import { Segmented } from '../components/profile';

jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

afterEach(async () => {
  await i18n.changeLanguage('es');
});

function Screen() {
  const { t } = useTranslation();
  return (
    <>
      <Text>{t('settings.language')}</Text>
      <Segmented
        options={[
          { value: 'es', label: 'Español' },
          { value: 'en', label: 'English' },
        ]}
        value={currentLanguage()}
        onChange={setLanguage}
      />
    </>
  );
}

it('starts in Spanish on a Spanish phone', () => {
  expect(currentLanguage()).toBe('es');
  expect(getLocale()).toBe('es-ES');
});

it('switches the UI to English at once and remembers it', async () => {
  render(<Screen />);
  expect(screen.getByText('Idioma')).toBeOnTheScreen();
  expect(screen.getByRole('radio', { name: 'Español' })).toBeSelected();

  fireEvent.press(screen.getByText('English'));

  expect(await screen.findByText('Language')).toBeOnTheScreen();
  expect(screen.getByRole('radio', { name: 'English' })).toBeSelected();
  expect(getLocale()).toBe('en-US');
  expect(AsyncStorage.setItem).toHaveBeenCalledWith('app-language-v1', 'en');
});
