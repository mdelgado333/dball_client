// Legal pages linked from Ajustes and the paywall (Apple guideline 3.1.2: a
// subscription screen must link the privacy policy and the terms of use).
//
// The same privacy URL goes in App Store Connect → App Privacy, and both go in
// the App Store description, so they must be public web pages, not in-app text.
import * as WebBrowser from 'expo-web-browser';
import { colors } from '../constants/theme';

// TODO(store): replace with the published pages before `eas build --profile production`.
// See the pre-submit checklist; App Review rejects dead links.
export const TERMS_URL = 'https://dball.app/terminos';
export const PRIVACY_URL = 'https://dball.app/privacidad';

/** Apple's standard EULA, which applies unless we upload our own in App Store Connect. */
export const APPLE_EULA_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

/** Opens a page in the in-app browser (SFSafariViewController on iOS). */
export const openLegal = (url: string) =>
  WebBrowser.openBrowserAsync(url, {
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
    controlsColor: colors.accent,
    toolbarColor: colors.bg,
    dismissButtonStyle: 'close',
  }).catch(() => {});
