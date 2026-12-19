// Keeps PostHog's `$app_language` equal to the UI language (i18next), including the
// saved choice restored at launch and every switch in Ajustes. The explicit
// `language-changed` event is tracked in Ajustes itself, so restores don't count as switches.
import { useEffect } from 'react';
import i18n, { currentLanguage } from '../i18n';
import { setAnalyticsLanguage } from './analytics';

export function useAnalyticsLanguage() {
  useEffect(() => {
    setAnalyticsLanguage(currentLanguage());
    const onChange = () => setAnalyticsLanguage(currentLanguage());
    i18n.on('languageChanged', onChange);
    return () => i18n.off('languageChanged', onChange);
  }, []);
}
