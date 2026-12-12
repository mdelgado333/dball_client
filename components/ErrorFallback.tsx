// Root error boundary. expo-router renders this in place of a route (the root
// layout included) when rendering throws; `retry` re-renders the route.
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ErrorBoundaryProps } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from './ui';
import { colors, fonts } from '../constants/theme';
import { Sentry } from '../lib/sentry';

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const { t } = useTranslation();

  // Render errors caught here never reach the global handler, so report them.
  useEffect(() => {
    Sentry.captureException(error, { tags: { area: 'error-boundary' } });
  }, [error]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t('error-boundary.title')}</Text>
      <Text style={styles.message}>{t('error-boundary.message')}</Text>
      <Button label={t('error-boundary.retry')} onPress={retry} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 12,
  },
  title: { color: colors.text, fontSize: 24, fontFamily: fonts.bold },
  message: { color: colors.textSecondary, fontSize: 16, lineHeight: 22, marginBottom: 12 },
});
