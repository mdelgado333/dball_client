// Opened by the password-reset email: dball://reset-password#access_token=…&type=recovery.
// Signs in with the link's tokens, then lets the user pick a new password.
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import AuthService from '../services/auth.service';
import { consumeAuthLink, sessionFromAuthUrl, useAuthLinkUrl } from '../lib/authLinks';
import { AuthInput, AuthShell, AuthSubmit } from '../components/auth';
import { intro } from '../constants/theme';

const MIN_LENGTH = 6; // Supabase's default minimum (Authentication → Policies).

type State = 'checking' | 'ready' | 'invalid';

export default function ResetPasswordScreen() {
  const { t } = useTranslation();
  const { url, ready } = useAuthLinkUrl();
  const [state, setState] = useState<State>('checking');
  const [password, setPassword] = useState('');
  const [repeated, setRepeated] = useState('');
  const [loading, setLoading] = useState(false);
  const handled = useRef(false);

  useEffect(() => {
    if (!ready) return; // still resolving the launch URL
    if (handled.current && !url) return; // the link we used was just consumed
    handled.current = true;
    consumeAuthLink();
    let cancelled = false;
    sessionFromAuthUrl(url)
      .then(async (session) => {
        // No tokens in the URL: fine if the link was already consumed and we are signed in.
        const ok = session ?? (await AuthService.getSession());
        if (!cancelled) setState(ok ? 'ready' : 'invalid');
      })
      .catch(() => !cancelled && setState('invalid'));
    return () => {
      cancelled = true;
    };
  }, [url, ready]);

  const submit = async () => {
    if (password.length < MIN_LENGTH) return Alert.alert(t('common.error'), t('auth.password-too-short', { count: MIN_LENGTH }));
    if (password !== repeated) return Alert.alert(t('common.error'), t('auth.password-mismatch'));
    setLoading(true);
    try {
      await AuthService.updatePassword(password);
      Alert.alert(t('auth.reset-done-title'), t('auth.reset-done-message'), [
        { text: t('common.ok'), onPress: () => router.replace('/(tabs)/(explore)') },
      ]);
    } catch (error) {
      const message = error instanceof Error && error.message ? error.message : t('auth.generic-error');
      Alert.alert(t('common.error'), message);
    } finally {
      setLoading(false);
    }
  };

  if (state === 'checking') {
    return (
      <AuthShell title={t('auth.link-checking')} back={false}>
        <ActivityIndicator color={intro.brand} />
      </AuthShell>
    );
  }

  if (state === 'invalid') {
    return (
      <AuthShell title={t('auth.link-expired-title')} text={t('auth.link-expired-message')} back={false}>
        <AuthSubmit label={t('auth.forgot-submit')} onPress={() => router.replace('/forgot-password')} />
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t('auth.reset-title')} text={t('auth.reset-text')} back={false}>
      <AuthInput
        placeholder={t('auth.new-password-placeholder')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        autoFocus
      />
      <AuthInput
        placeholder={t('auth.confirm-password-placeholder')}
        value={repeated}
        onChangeText={setRepeated}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <AuthSubmit label={t('auth.reset-submit')} onPress={submit} loading={loading} />
    </AuthShell>
  );
}
