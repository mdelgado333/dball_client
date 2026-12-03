// Suscripción (Figma "V1 · Perfil · Color"). Reached from Perfil when subscribed.
// Purchases are mocked until store billing is wired, so "Gestionar o cancelar" opens
// the store's subscription page and "Restaurar compras" is a no-op for now.
import React from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/ui';
import { ListGroup, ListRow, Pill, ScreenHeader, SectionTitle } from '../components/profile';
import { MOCK_ACCOUNT, findProgram } from '../lib/mocks';
import { colors, fonts } from '../constants/theme';

const MANAGE_URL = Platform.select({
  ios: 'https://apps.apple.com/account/subscriptions',
  default: 'https://play.google.com/store/account/subscriptions',
});

export default function SubscriptionScreen() {
  const { t } = useTranslation();
  const sub = MOCK_ACCOUNT.subscription;

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t('subscription.title')} />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.plan}>
          <Text style={styles.eyebrow}>{t('subscription.current-plan').toUpperCase()}</Text>
          <Text style={styles.planName}>{t('subscription.plan-name', { plan: t(`paywall.plan-${sub.planId}`) })}</Text>
          <Text style={styles.price}>{t(`paywall.plan-${sub.planId}-price`)}</Text>
          <Text style={styles.muted}>{t('subscription.renews', { date: sub.renewsOn })}</Text>
          <Button variant="secondary" label={t('subscription.change-plan')} onPress={() => router.push('/modal')} style={{ marginTop: 8 }} />
        </View>

        <ListGroup>
          <ListRow
            icon="external"
            title={t('subscription.manage')}
            subtitle={t('subscription.manage-hint')}
            onPress={() => Linking.openURL(MANAGE_URL)}
          />
          <ListRow icon="restore" title={t('subscription.restore')} subtitle={t('subscription.restore-hint')} />
        </ListGroup>

        {MOCK_ACCOUNT.purchases.length > 0 && (
          <>
            <SectionTitle title={t('subscription.purchased')} />
            <ListGroup>
              {MOCK_ACCOUNT.purchases.map((p) => (
                <ListRow
                  key={p.programId}
                  icon="purchase"
                  title={findProgram(p.programId)?.title ?? p.programId}
                  subtitle={t('subscription.purchase-meta', { price: p.price, date: p.date })}
                  right={<Pill tone="tint" label={t('subscription.owned-tag')} />}
                  onPress={() => router.push(`/program/${p.programId}`)}
                />
              ))}
            </ListGroup>
          </>
        )}

        <Text style={[styles.muted, { fontSize: 12 }]}>{t('subscription.footnote', { date: sub.accessUntil })}</Text>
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
