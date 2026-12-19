// Suscripción (Figma "V1 · Perfil · Color"). Reached from Perfil when subscribed.
// Plan and renewal come from RevenueCat; programs bought once are listed below.
// Cancelling happens in the store (Apple / Google require it), so we link there.
import React from 'react';
import { Alert, Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { getLocale } from '../i18n';
import { Button } from '../components/ui';
import { ListGroup, ListRow, Pill, ScreenHeader, SectionTitle } from '../components/profile';
import { useContent } from '../context/Content';
import { useSession } from '../context/Session';
import { usePurchases } from '../context/Purchases';
import { colors, fonts } from '../constants/theme';
import { trackRestore } from '../lib/analytics';

const MANAGE_URL = Platform.select({
  ios: 'https://apps.apple.com/account/subscriptions',
  default: 'https://play.google.com/store/account/subscriptions',
});

export default function SubscriptionScreen() {
  const { t } = useTranslation();
  const { restore } = useSession();
  const { activePlan, ownedPrograms } = usePurchases();
  const { findProgram } = useContent();
  // activePlan is missing only with the development-build switch (no RevenueCat).
  const planId = activePlan?.planId ?? 'monthly';
  const fmt = (d: Date | undefined, opts: Intl.DateTimeFormatOptions) => d?.toLocaleDateString(getLocale(), opts) ?? '—';
  const renewsOn = fmt(activePlan?.expiresAt, { day: 'numeric', month: 'long', year: 'numeric' });
  const accessUntil = fmt(activePlan?.expiresAt, { day: 'numeric', month: 'long' });
  const purchases = [...ownedPrograms].map((id) => ({ programId: id, program: findProgram(id) }));

  const onRestore = async () => {
    try {
      await trackRestore('subscription-screen', restore);
      Alert.alert(t('subscription.restored'));
    } catch {
      Alert.alert(t('paywall.error-title'), t('paywall.error-text'));
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t('subscription.title')} />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.plan}>
          <Text style={styles.eyebrow}>{t('subscription.current-plan').toUpperCase()}</Text>
          <Text style={styles.planName}>{t('subscription.plan-name', { plan: t(`paywall.plan-${planId}`) })}</Text>
          <Text style={styles.price}>{t(`paywall.plan-${planId}-price`)}</Text>
          <Text style={styles.muted}>{t('subscription.renews', { date: renewsOn })}</Text>
          <Button variant="secondary" label={t('subscription.change-plan')} onPress={() => router.push({ pathname: '/modal', params: { source: 'subscription-change-plan' } })} style={{ marginTop: 8 }} />
        </View>

        <ListGroup>
          <ListRow
            icon="external"
            title={t('subscription.manage')}
            subtitle={t('subscription.manage-hint')}
            onPress={() => Linking.openURL(MANAGE_URL)}
          />
          <ListRow icon="restore" title={t('subscription.restore')} subtitle={t('subscription.restore-hint')} onPress={onRestore} />
        </ListGroup>

        {purchases.length > 0 && (
          <>
            <SectionTitle title={t('subscription.purchased')} />
            <ListGroup>
              {purchases.map((p) => (
                <ListRow
                  key={p.programId}
                  icon="purchase"
                  title={p.program?.title ?? p.programId}
                  subtitle={t('subscription.purchase-meta-short')}
                  right={<Pill tone="tint" label={t('subscription.owned-tag')} />}
                  onPress={() => router.push(`/program/${p.programId}`)}
                />
              ))}
            </ListGroup>
          </>
        )}

        <Text style={[styles.muted, { fontSize: 12 }]}>{t('subscription.footnote', { date: accessUntil })}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { paddingHorizontal: 20, paddingBottom: 40, gap: 20 },
  plan: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.accent, borderRadius: 14, padding: 20, gap: 6 },
  eyebrow: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textMuted },
  planName: { fontFamily: fonts.bold, fontSize: 22, color: colors.text },
  price: { fontFamily: fonts.medium, fontSize: 15, color: colors.textSecondary },
  muted: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },
});
