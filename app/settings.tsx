// Ajustes (Figma "V1 · Perfil · Color"). Toggles flip on tap (local state until
// notifications exist). Dev builds also get the demo switches that used to live
// on Perfil, to reach the free / subscriber states.
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import AuthService from '../services/auth.service';
import { Button } from '../components/ui';
import { ListGroup, ListRow, ScreenHeader, SectionTitle, Segmented, Toggle } from '../components/profile';
import { Language, currentLanguage, setLanguage } from '../i18n';
import { Units, setUnits, useUnits } from '../lib/units';
import { useSession } from '../context/Session';
import { useAccount } from '../lib/useAccount';
import { PRIVACY_URL, TERMS_URL, openLegal } from '../lib/legal';
import { colors, fonts } from '../constants/theme';
import { track } from '../lib/analytics';

// Reminders aren't scheduled yet; this is the time they will default to.
const DEFAULT_REMINDER_TIME = '19:00';

// Each language is named in itself, whatever the UI language is.
const LANGUAGE_OPTIONS: { value: Language; label: string }[] = [
  { value: 'es', label: 'Español' },
  { value: 'en', label: 'English' },
];

// Same labels in every language.
const UNIT_OPTIONS: { value: Units; label: string }[] = [
  { value: 'metric', label: 'kg · cm' },
  { value: 'imperial', label: 'lb · in' },
];

export default function SettingsScreen() {
  const { t } = useTranslation();
  const units = useUnits();
  const account = useAccount();
  const [reminder, setReminder] = useState(true);
  const [newPrograms, setNewPrograms] = useState(true);
  const [offers, setOffers] = useState(false);

  const [deleting, setDeleting] = useState(false);

  const logout = async () => {
    await AuthService.logout().catch(() => {});
    router.replace('/');
  };

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      await AuthService.deleteAccount();
      Alert.alert(t('settings.deleted'));
      router.replace('/');
    } catch {
      Alert.alert(t('settings.delete-error'));
    } finally {
      setDeleting(false);
    }
  };

  const confirmDelete = () =>
    Alert.alert(t('settings.delete-confirm-title'), t('settings.delete-confirm-text'), [
      { text: t('settings.cancel'), style: 'cancel' },
      { text: t('settings.delete-confirm-cta'), style: 'destructive', onPress: deleteAccount },
    ]);

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t('settings.title')} />
      <ScrollView contentContainerStyle={styles.body}>
        <SectionTitle eyebrow title={t('settings.account')} />
        <ListGroup>
          <ListRow icon="user" title={t('settings.name')} value={account.name} />
          <ListRow icon="mail" title={t('settings.email')} value={account.email} />
          <ListRow icon="lock-20" title={t('settings.password')} value={t('settings.password-change')} onPress={account.signedIn ? () => router.push({ pathname: '/forgot-password', params: { email: account.email } }) : undefined} />
        </ListGroup>

        <SectionTitle eyebrow title={t('settings.training')} />
        <ListGroup>
          <ListRow
            icon="bell"
            title={t('settings.reminder')}
            subtitle={t('settings.reminder-hint')}
            right={<Toggle value={reminder} onChange={setReminder} />}
          />
          <ListRow icon="clock-20" title={t('settings.reminder-time')} value={DEFAULT_REMINDER_TIME} />
        </ListGroup>

        <SectionTitle eyebrow title={t('settings.notifications')} />
        <ListGroup>
          <ListRow icon="star" title={t('settings.new-programs')} right={<Toggle value={newPrograms} onChange={setNewPrograms} />} />
          <ListRow icon="tag" title={t('settings.offers')} right={<Toggle value={offers} onChange={setOffers} />} />
        </ListGroup>

        <SectionTitle eyebrow title={t('settings.app')} />
        <ListGroup>
          <ListRow
            dense
            icon="globe"
            title={t('settings.language')}
            right={<Segmented<Language> options={LANGUAGE_OPTIONS} value={currentLanguage()} onChange={(lang) => (lang !== currentLanguage() && track('language-changed', { language: lang, previous: currentLanguage() }), setLanguage(lang))} />}
          />
          <ListRow
            dense
            icon="settings"
            title={t('settings.units')}
            right={<Segmented<Units> options={UNIT_OPTIONS} value={units} onChange={(u) => (u !== units && track('units-changed', { units: u, previous: units }), setUnits(u))} />}
          />
          <ListRow icon="file" title={t('settings.terms')} onPress={() => openLegal(TERMS_URL)} />
          <ListRow icon="shield" title={t('settings.privacy')} onPress={() => openLegal(PRIVACY_URL)} />
        </ListGroup>

        <Button variant="secondary" label={t('settings.logout')} onPress={logout} />
        {/* Apple requires in-app account deletion (guideline 5.1.1(v)). */}
        {account.signedIn && (
          <Pressable onPress={confirmDelete} disabled={deleting} hitSlop={8}>
            <Text style={styles.delete}>{deleting ? t('common.loading') : t('settings.delete-account')}</Text>
          </Pressable>
        )}
        <Text style={styles.version}>{t('settings.version', { version: Constants.expoConfig?.version ?? '1.0.0' })}</Text>

        {__DEV__ && <DemoSwitches />}
      </ScrollView>
    </View>
  );
}

function DemoSwitches() {
  const { t } = useTranslation();
  const { isSubscriber, setSubscriber, resetProgress } = useSession();
  return (
    <View style={{ gap: 12, marginTop: 12 }}>
      <SectionTitle eyebrow title={t('settings.mock-section')} />
      <View style={styles.demo}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.demoTitle}>{t('settings.mock-subscriber')}</Text>
            <Text style={styles.version}>{t('settings.mock-subscriber-hint')}</Text>
          </View>
          <Toggle value={isSubscriber} onChange={setSubscriber} />
        </View>
        <Pressable onPress={resetProgress} hitSlop={8} style={{ alignSelf: 'flex-start' }}>
          <Text style={styles.demoReset}>{t('settings.mock-reset')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { paddingHorizontal: 20, paddingBottom: 48, gap: 20 },
  delete: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textMuted, textAlign: 'center' },
  version: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted, textAlign: 'center' },
  demo: { backgroundColor: colors.surface, borderRadius: 14, padding: 16, gap: 12 },
  demoTitle: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  demoReset: { fontFamily: fonts.semibold, fontSize: 14, color: colors.accent },
});
