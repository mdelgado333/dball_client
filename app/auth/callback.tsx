// Opened by the sign-up confirmation email: dball://auth/callback#access_token=…&type=signup.
// Signs the user in with the link's tokens and goes to Explore.
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import AuthService from '../../services/auth.service';
import { consumeAuthLink, useAuthLinkUrl } from '../../lib/authLinks';
import { AuthShell, AuthSubmit } from '../../components/auth';
import { intro } from '../../constants/theme';

export default function AuthCallbackScreen() {
  const { t } = useTranslation();
  const { url, ready } = useAuthLinkUrl();
  const [failed, setFailed] = useState(false);
  const handled = useRef(false);

  useEffect(() => {
    if (!ready) return;
    if (handled.current && !url) return; // the link we used was just consumed
    handled.current = true;
    consumeAuthLink();
    AuthService.signInFromLink(url)
      .then((session) => (session ? router.replace('/(tabs)/(explore)') : setFailed(true)))
      .catch(() => setFailed(true));
  }, [url, ready]);

  if (failed) {
    return (
      <AuthShell title={t('auth.link-expired-title')} text={t('auth.confirm-link-expired-message')} back={false}>
        <AuthSubmit label={t('auth.login')} onPress={() => router.replace('/')} />
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t('auth.link-checking')} back={false}>
      <ActivityIndicator color={intro.brand} />
    </AuthShell>
  );
}
