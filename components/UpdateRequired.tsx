import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, fonts } from '../constants/theme';
import { openAppStore, useUpdateRequired } from '../lib/minVersion';
import { Button } from './ui';

/** Full-screen "update the app" wall, shown when this build is below app_config.min_ios_version. */
export function UpdateRequired() {
  const { t } = useTranslation();
  if (!useUpdateRequired()) return null;
  return (
    <View style={styles.root} accessibilityViewIsModal>
      <Text style={styles.title}>{t('update.title')}</Text>
      <Text style={styles.text}>{t('update.text')}</Text>
      <Button label={t('update.cta')} onPress={openAppStore} style={styles.cta} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
  title: { color: colors.text, fontFamily: fonts.bold, fontSize: 24, textAlign: 'center' },
  text: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  cta: { alignSelf: 'stretch', marginTop: 12 },
});
