// UI text in Spanish and English. The language follows the phone (or the per-app
// language in iOS Settings): Spanish for Spanish phones, English for everything else.
// Program content comes from Supabase in the language it was written in.
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { deviceLocale } from './device';
import es from './locales/es.json';
import en from './locales/en.json';

export type Language = 'es' | 'en';

const device = deviceLocale();
export const language: Language = device.toLowerCase().startsWith('es') ? 'es' : 'en';

/** BCP 47 tag for dates and prices: the phone's own locale when it speaks our language (es-MX, en-GB…). */
export const locale = device.toLowerCase().startsWith(language) ? device : language === 'es' ? 'es-ES' : 'en-US';

i18n.use(initReactI18next).init({
  resources: {
    es: { translation: es },
    en: { translation: en },
  },
  lng: language,
  fallbackLng: 'es',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
