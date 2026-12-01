// Día — entrenamiento (Figma V0 · Programa + Día), dark Design System palette.
import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BackButton, CtaBar, ExerciseRow, VideoHero } from '../../components/ui';
import { useMockSession } from '../../context/MockSession';
import { findDay } from '../../lib/mocks';
import { colors, fonts } from '../../constants/theme';

export default function DayScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { completed, completeDay } = useMockSession();
  const found = findDay(id);

  if (!found) {
    return (
      <View style={[styles.screen, { alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={styles.subtitle}>{t('common.not-found')}</Text>
      </View>
    );
  }

  const { program, week, day } = found;
  const isDone = completed.has(day.id);

  // The exercise player is still pending design, so the CTA just marks the day done for now.
  const finish = () => {
    completeDay(day.id);
    Alert.alert(t('day.completed'), undefined, [{ text: t('common.ok'), onPress: () => router.back() }]);
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: 150 }}>
        <VideoHero label={t('day.session-video', { length: day.videoLength })} />
        <View style={styles.body}>
          <Text style={styles.eyebrow}>
            {t('day.eyebrow', { program: program.title, week: week.number, day: day.dayNumber }).toUpperCase()}
          </Text>
          <Text style={styles.title}>{day.title}</Text>
          <Text style={styles.subtitle}>{day.subtitle}</Text>
          <Text style={styles.meta}>
            {t('day.meta', { minutes: day.minutes, exercises: day.exercises.length, equipment: program.equipment })}
          </Text>
          <Text style={styles.description}>{day.description}</Text>

          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>{t('day.exercises')}</Text>
            <Text style={styles.sectionCount}>{day.exercises.length}</Text>
          </View>
          {day.exercises.map((e) => (
            <ExerciseRow key={e.id} title={e.title} meta={e.dosage} />
          ))}
        </View>
      </ScrollView>
      <BackButton />
      {!isDone && <CtaBar label={t('day.cta-start')} onPress={finish} />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { paddingHorizontal: 20, paddingTop: 8, gap: 12 },
  eyebrow: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 0.96, color: colors.textMuted },
  title: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 34, color: colors.text },
  subtitle: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 22, color: colors.textSecondary },
  meta: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },
  description: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.textSecondary },
  sectionRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  sectionTitle: { flex: 1, fontFamily: fonts.semibold, fontSize: 18, color: colors.text },
  sectionCount: { fontFamily: fonts.medium, fontSize: 14, color: colors.textMuted },
});
