// Legal pages linked from Ajustes and the paywall (Apple guideline 3.1.2: a
// subscription screen must link the privacy policy and the terms of use).
//
// The same URLs go in App Store Connect (privacy policy, support, and the terms
// in the description), so they must be public web pages, not in-app text. They
// open in the app's language.
import * as WebBrowser from 'expo-web-browser';
import { colors } from '../constants/theme';
import { Language, currentLanguage } from '../i18n';

const SITE = 'https://www.dballhub.com';

/** Published pages per app language (source texts: docs/legal/). */
const PAGES = {
  terms: { es: `${SITE}/terminos`, en: `${SITE}/en/terms` },
  privacy: { es: `${SITE}/privacidad`, en: `${SITE}/en/privacy` },
  support: { es: `${SITE}/soporte`, en: `${SITE}/en/support` },
} as const;

/** Apple's standard EULA, which applies unless we upload our own in App Store Connect. */
export const APPLE_EULA_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

export type LegalPage = keyof typeof PAGES | 'eula';

/** The page in the app's current language. */
export const legalUrl = (page: LegalPage, language: Language = currentLanguage()) =>
  page === 'eula' ? APPLE_EULA_URL : PAGES[page][language];

/** Opens a page in the in-app browser (SFSafariViewController on iOS). */
export const openLegal = (page: LegalPage) =>
  WebBrowser.openBrowserAsync(legalUrl(page), {
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
    controlsColor: colors.accent,
    toolbarColor: colors.bg,
    dismissButtonStyle: 'close',
  }).catch(() => {});
