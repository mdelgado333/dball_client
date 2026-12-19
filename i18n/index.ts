// UI text in Spanish and English. By default the language follows the phone (English
// phones get English, everything else Spanish); the user can override it in Ajustes.
// That choice is saved on the device and, when signed in, on the account
// (context/Session), so it follows them to a new phone. Program content comes from Supabase in the
// language it was written in.
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { deviceLocale } from './device';
import es from './locales/es.json';
import en from './locales/en.json';

export type Language = 'es' | 'en';
export const LANGUAGES: Language[] = ['es', 'en'];

const LANGUAGE_KEY = 'app-language-v1';
const device = deviceLocale();
const deviceLanguage: Language = device.toLowerCase().startsWith('en') ? 'en' : 'es';

i18n.use(initReactI18next).init({
  resources: {
    es: { translation: es },
    en: { translation: en },
  },
  lng: deviceLanguage,
  fallbackLng: 'es',
  interpolation: {
    escapeValue: false,
  },
});

/** The language the UI is in right now. */
export const currentLanguage = (): Language => (i18n.language === 'en' ? 'en' : 'es');

/** BCP 47 tag for dates and prices: the phone's own locale when it speaks the UI language (es-MX, en-GB…). */
export const getLocale = (): string => {
  const lang = currentLanguage();
  return device.toLowerCase().startsWith(lang) ? device : lang === 'es' ? 'es-ES' : 'en-US';
};

type ChosenListener = (lang: Language) => void;
const chosenListeners = new Set<ChosenListener>();

/** Called when the user picks a language by hand (not when it comes from their account). */
export function onLanguageChosen(listener: ChosenListener) {
  chosenListeners.add(listener);
  return () => {
    chosenListeners.delete(listener);
  };
}

/**
 * Switch the UI language now and remember it on this device. `fromAccount` is for
 * applying the language saved on the user's account, which must not be saved back.
 */
export async function setLanguage(lang: Language, { fromAccount = false }: { fromAccount?: boolean } = {}) {
  await i18n.changeLanguage(lang);
  AsyncStorage.setItem(LANGUAGE_KEY, lang).catch(() => {});
  if (!fromAccount) chosenListeners.forEach((listener) => listener(lang));
}

// A saved choice wins over the phone's language.
AsyncStorage.getItem(LANGUAGE_KEY)
  .then((saved) => {
    if ((saved === 'es' || saved === 'en') && saved !== i18n.language) i18n.changeLanguage(saved);
  })
  .catch(() => {});

export default i18n;
