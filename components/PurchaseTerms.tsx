// Legal footer for every screen that sells a subscription: the 3-plan paywall,
// the unlock sheet and the program upsell. Apple guideline 3.1.2 requires the
// auto-renewal terms plus working links to the terms of use (EULA) and the
// privacy policy wherever a subscription can be bought.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { APPLE_EULA_URL, PRIVACY_URL, TERMS_URL, openLegal } from '../lib/legal';
import { colors, fonts } from '../constants/theme';

export function PurchaseTerms({ onRestore }: { onRestore?: () => void }) {
  const { t } = useTranslation();
  const links: { label: string; onPress: () => void }[] = [
    ...(onRestore ? [{ label: t('paywall.restore-purchase'), onPress: onRestore }] : []),
    { label: t('paywall.terms'), onPress: () => openLegal(TERMS_URL) },
    { label: t('paywall.privacy'), onPress: () => openLegal(PRIVACY_URL) },
    { label: t('paywall.eula'), onPress: () => openLegal(APPLE_EULA_URL) },
  ];
  return (
    <View style={s.root}>
      <Text style={s.disclosure}>{t('paywall.auto-renew-disclosure')}</Text>
      <View style={s.links}>
        {links.map((link, i) => (
          <React.Fragment key={link.label}>
            {i > 0 && <Text style={s.dot}>·</Text>}
            <Pressable onPress={link.onPress} hitSlop={8}>
              <Text style={s.link}>{link.label}</Text>
            </Pressable>
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { alignSelf: 'stretch', gap: 10 },
  disclosure: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 15, color: colors.textMuted, textAlign: 'center' },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', columnGap: 6, rowGap: 4 },
  link: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSecondary, textDecorationLine: 'underline' },
  dot: { fontFamily: fonts.regular, fontSize: 13, color: colors.text },
});
