// Perfil is not designed yet. For now it hosts the demo switches that reach every
// Programa state from the Figma file, plus logout.
import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import AuthService from '../../services/auth.service';
import { useMockSession } from '../../context/MockSession';
import { Button } from '../../components/ui';
import { colors, fonts } from '../../constants/theme';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { isSubscriber, setSubscriber, resetProgress } = useMockSession();

  const logout = async () => {
    await AuthService.logout().catch(() => {});
    router.replace('/');
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 24 }]}>
      <Text style={styles.title}>{t('profile.title')}</Text>

      <Text style={styles.section}>{t('profile.mock-section')}</Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.rowTitle}>{t('profile.mock-subscriber')}</Text>
            <Text style={styles.rowHint}>{t('profile.mock-subscriber-hint')}</Text>
          </View>
          <Switch
            value={isSubscriber}
            onValueChange={setSubscriber}
            trackColor={{ true: colors.accent, false: colors.surface2 }}
            thumbColor={colors.text}
          />
        </View>
        <Pressable onPress={resetProgress} style={styles.reset}>
          <Text style={styles.resetText}>{t('profile.mock-reset')}</Text>
        </Pressable>
      </View>

      <Button variant="secondary" label={t('profile.logout')} onPress={logout} style={{ marginTop: 'auto', marginBottom: 24 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 20, gap: 12 },
  title: { fontFamily: fonts.bold, fontSize: 28, color: colors.text, marginBottom: 12 },
  section: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 0.72, color: colors.textMuted, textTransform: 'uppercase' },
  card: { backgroundColor: colors.surface, borderRadius: 14, padding: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowTitle: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  rowHint: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },
  reset: { alignSelf: 'flex-start' },
  resetText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.accent },
});
