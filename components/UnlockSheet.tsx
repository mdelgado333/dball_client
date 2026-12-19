// Modal — desbloquear programa (Figma V0, built in the dark Design System palette).
import React, { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';
import { Button } from './ui';
import { colors, fonts } from '../constants/theme';
import type { Program } from '../lib/content';
import { useSession } from '../context/Session';
import { usePurchases } from '../context/Purchases';
import { track, trackPurchase, trackRestore } from '../lib/analytics';
import { PurchaseTerms } from './PurchaseTerms';
import { useMonthlySubscription } from '../lib/useMonthlySubscription';

type Option = 'program' | 'full';

export function UnlockSheet({ program, visible, onClose }: { program: Program; visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [option, setOption] = useState<Option>('program');
  const [busy, setBusy] = useState(false);
  const { buyProgram, restore } = useSession();
  const { configured } = usePurchases();
  useEffect(() => { if (visible) track('paywall-viewed', { source: 'program-unlock', program_id: program.id }); }, [visible, program.id]);

  const monthly = useMonthlySubscription('program-unlock');

  // "Comprar por 59,90 €" buys this program once; "DBALL completo" subscribes monthly
  // right here (the 3-plan paywall is only for Explore / Perfil, fewer steps here).
  const onConfirm = async () => {
    if (option === 'full') {
      if ((await monthly.run()) === 'purchased') onClose();
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      if ((await trackPurchase({ product: 'program', line: 'vert', program_id: program.id, source: 'program-unlock', mock: !configured }, () => buyProgram(program.id))) === 'purchased') onClose();
    } catch {
      Alert.alert(t('paywall.error-title'), t('paywall.error-text'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable style={styles.scrim} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 34) }]}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>{t('unlock.title', { title: program.title })}</Text>
            <Pressable onPress={onClose} style={styles.close} hitSlop={8}>
              <Icon name="close" size={14} color={colors.text} />
            </Pressable>
          </View>
          <Text style={styles.subtitle}>{t('unlock.subtitle')}</Text>

          <OptionCard
            active={option === 'program'}
            onPress={() => setOption('program')}
            title={t('unlock.option-program')}
            detail={t('unlock.option-program-detail', { months: program.months.length })}
            price={program.priceOnce}
            period={t('unlock.option-program-period')}
          />
          <OptionCard
            active={option === 'full'}
            onPress={() => setOption('full')}
            title={t('unlock.option-full')}
            detail={t('unlock.option-full-detail')}
            price={monthly.price}
            period={t('unlock.option-full-period')}
          />

          <Button
            label={
              busy || monthly.busy
                ? t('common.loading')
                : option === 'program'
                  ? t('unlock.cta-buy', { price: program.priceOnce })
                  : t('unlock.cta-subscribe', { price: monthly.price })
            }
            onPress={onConfirm}
            style={{ borderRadius: 12 }}
          />
          <PurchaseTerms
            onRestore={() =>
              trackRestore('program-unlock', restore)
                .then(onClose)
                .catch(() => Alert.alert(t('paywall.error-title'), t('paywall.error-text')))
            }
          />
        </View>
      </View>
    </Modal>
  );
}

function OptionCard(props: { active: boolean; onPress: () => void; title: string; detail: string; price: string; period: string }) {
  return (
    <Pressable onPress={props.onPress} style={[styles.option, props.active && styles.optionActive]}>
      {props.active ? (
        <Icon name="radio-on" size={20} color={colors.accent} color2={colors.surface} />
      ) : (
        <Icon name="radio-off" size={20} color={colors.borderStrong} />
      )}
      <View style={styles.optionText}>
        <Text style={styles.optionTitle}>{props.title}</Text>
        <Text style={styles.optionDetail}>{props.detail}</Text>
      </View>
      <View style={styles.price}>
        <Text style={styles.priceValue}>{props.price}</Text>
        <Text style={styles.pricePeriod}>{props.period}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 10,
    paddingHorizontal: 20,
    gap: 14,
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1, fontFamily: fonts.bold, fontSize: 20, color: colors.text },
  close: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  subtitle: { fontFamily: fonts.regular, fontSize: 14, color: colors.textMuted },

  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface2,
  },
  optionActive: { borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.accentTint },
  optionText: { flex: 1, gap: 4 },
  optionTitle: { fontFamily: fonts.semibold, fontSize: 16, color: colors.text },
  optionDetail: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },
  price: { alignItems: 'flex-end', gap: 2 },
  priceValue: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  pricePeriod: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },

});
