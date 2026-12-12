// Paywall — modal (Figma V1 · Paywall). Bottom sheet over a dimmed backdrop.
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Icon } from '../components/Icon';
import { Button } from '../components/ui';
import { PLANS, PlanId } from '../lib/plans';
import { useSession } from '../context/Session';
import { usePurchases } from '../context/Purchases';
import { colors, fonts } from '../constants/theme';
import { PaywallSource, track, trackPurchase, trackRestore } from '../lib/analytics';
import { APPLE_EULA_URL, PRIVACY_URL, TERMS_URL, openLegal } from '../lib/legal';

const PLAN_KEYS: Record<PlanId, string> = { monthly: 'monthly', quarterly: 'quarterly', annual: 'annual' };

export default function PaywallModal() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [plan, setPlan] = useState<PlanId>('monthly');
  const [busy, setBusy] = useState(false);
  const { subscribe, restore } = useSession();
  const { priceFor, configured } = usePurchases();
  const source: PaywallSource | 'unknown' = useLocalSearchParams<{ source?: PaywallSource }>().source ?? 'unknown';
  useEffect(() => track('paywall-viewed', { source }), [source]);
  const close = () => router.back();

  // Store price when RevenueCat has loaded offerings, else the Figma copy.
  const priceLabel = (id: PlanId) => {
    const price = priceFor(id);
    return price ? t(`paywall.plan-${id}-price-store`, { price }) : t(`paywall.plan-${PLAN_KEYS[id]}-price`);
  };

  const run = async (action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await action();
      if (result !== 'cancelled') close();
    } catch {
      Alert.alert(t('paywall.error-title'), t('paywall.error-text'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <Pressable style={styles.scrim} onPress={close} />
      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 34) }]}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>{t('paywall.title')}</Text>
        </View>
        <View style={styles.body}>
          <View style={styles.benefits}>
            {['unlock-library', 'unlock-workouts', 'unlock-courses'].map((k) => (
              <View key={k} style={styles.benefit}>
                <Icon name="check-accent" size={18} color={colors.accent} />
                <Text style={styles.benefitText}>{t(`paywall.${k}`)}</Text>
              </View>
            ))}
          </View>

          {/* Plan picker: tap a plan to select it (exclusive). */}
          <View style={styles.plans}>
            {PLANS.map((p) => {
              const active = p.id === plan;
              const key = PLAN_KEYS[p.id];
              return (
                <Pressable key={p.id} onPress={() => (setPlan(p.id), track('paywall-plan-selected', { plan: p.id, source }))} style={[styles.plan, active && styles.planActive]}>
                  <View style={styles.planTop}>
                    <Text style={styles.planName}>{t(`paywall.plan-${key}`)}</Text>
                    {p.badgeKey && (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>{t(p.badgeKey)}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.planPrice}>{priceLabel(p.id)}</Text>
                </Pressable>
              );
            })}
          </View>

          <Button
            label={busy ? t('common.loading') : t('paywall.subscribe')}
            onPress={() => run(() => trackPurchase({ product: 'subscription', line: 'vert', plan, source, mock: !configured }, () => subscribe(plan)))}
            style={{ alignSelf: 'stretch', borderRadius: 12 }}
          />
          <Pressable onPress={close} hitSlop={8}>
            <Text style={styles.link}>{t('paywall.not-interested')}</Text>
          </Pressable>
          {/* Apple guideline 3.1.2: auto-renewal terms plus links to the terms of use (EULA) and privacy policy. */}
          <Text style={styles.disclosure}>{t('paywall.auto-renew-disclosure')}</Text>
          <View style={styles.footer}>
            <Pressable onPress={() => run(() => trackRestore(source, restore))} hitSlop={8}>
              <Text style={styles.footerLink}>{t('paywall.restore-purchase')}</Text>
            </Pressable>
            <Text style={styles.footerDot}>·</Text>
            <Pressable onPress={() => openLegal(TERMS_URL)} hitSlop={8}>
              <Text style={styles.footerLink}>{t('paywall.terms')}</Text>
            </Pressable>
            <Text style={styles.footerDot}>·</Text>
            <Pressable onPress={() => openLegal(PRIVACY_URL)} hitSlop={8}>
              <Text style={styles.footerLink}>{t('paywall.privacy')}</Text>
            </Pressable>
            <Text style={styles.footerDot}>·</Text>
            <Pressable onPress={() => openLegal(APPLE_EULA_URL)} hitSlop={8}>
              <Text style={styles.footerLink}>{t('paywall.eula')}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.scrim },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 14, borderTopRightRadius: 14, overflow: 'hidden' },
  sheetHeader: { height: 53, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: colors.border },
  sheetTitle: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  body: { paddingTop: 24, paddingHorizontal: 20, gap: 18, alignItems: 'center' },
  benefits: { alignSelf: 'stretch', gap: 8 },
  benefit: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  benefitText: { fontFamily: fonts.regular, fontSize: 14, color: colors.text },

  plans: { alignSelf: 'stretch', gap: 10 },
  plan: {
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 4,
  },
  planActive: { backgroundColor: colors.accentTint, borderWidth: 2, borderColor: colors.accent },
  planTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  planName: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  planPrice: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSecondary },
  badge: { borderWidth: 1, borderColor: colors.accent, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.accent },

  link: { fontFamily: fonts.regular, fontSize: 15, color: colors.textSecondary, textDecorationLine: 'underline' },
  disclosure: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 15, color: colors.textMuted, textAlign: 'center' },
  footer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', columnGap: 6, rowGap: 4 },
  footerLink: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSecondary, textDecorationLine: 'underline' },
  footerDot: { fontFamily: fonts.regular, fontSize: 13, color: colors.text },
});
