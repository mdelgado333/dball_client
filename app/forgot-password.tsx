// "¿Olvidaste tu contraseña?" — asks Supabase to email a reset link, which opens
// app/reset-password.tsx. Also reached from Ajustes → Contraseña with the email prefilled.
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import AuthService from '../services/auth.service';
import { AuthInput, AuthShell, AuthSubmit } from '../components/auth';

const EMAIL = /^[\w-]+(\.[\w-]+)*@([\w-]+\.)+[a-zA-Z]{2,7}$/;

export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!EMAIL.test(email.trim())) return Alert.alert(t('common.error'), t('auth.invalid-email'));
    setLoading(true);
    try {
      await AuthService.requestPasswordReset(email);
      Alert.alert(t('auth.forgot-sent-title'), t('auth.forgot-sent-message'), [
        { text: t('common.ok'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) },
      ]);
    } catch (error) {
      const message = error instanceof Error && error.message ? error.message : t('auth.generic-error');
      Alert.alert(t('common.error'), message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title={t('auth.forgot-title')} text={t('auth.forgot-text')}>
      <AuthInput
        placeholder={t('auth.email-placeholder')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        autoFocus={!email}
      />
      <AuthSubmit label={t('auth.forgot-submit')} onPress={submit} loading={loading} />
    </AuthShell>
  );
}
