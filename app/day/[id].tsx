// Día — entrenamiento (Figma V0 · Programa + Día), dark Design System palette.
import React, { useEffect } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dosageOf, formatRest } from '../../lib/content';
import { convertLoad, useUnits } from '../../lib/units';
import { getLocale } from '../../i18n';
import { BackButton, CtaBar, ExerciseRow } from '../../components/ui';
import { useSession } from '../../context/Session';
import { useContent } from '../../context/Content';
import { colors, fonts } from '../../constants/theme';
import { track } from '../../lib/analytics';

export default function DayScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const units = useUnits();
  const insets = useSafeAreaInsets();
  const { completed } = useSession();
  const { findDay, status } = useContent();
  const found = findDay(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (found) track('day-opened', { program_id: found.program.id, day_id: found.day.id, week: found.week.number, day_number: found.day.dayNumber, completed: completed.has(found.day.id) }); }, [found?.day.id]);

  if (!found) {
    return (
      <View style={[styles.screen, { alignItems: 'center', justifyContent: 'center' }]}>
        {status === 'loading' ? (
          <ActivityIndicator color={colors.accent} />
        ) : (
          <Text style={styles.subtitle}>{t('common.not-found')}</Text>
        )}
      </View>
    );
  }

  const { program, week, day } = found;
  const isDone = completed.has(day.id);

  const openPlayer = (exercise = 0) => router.push({ pathname: '/workout/[dayId]', params: { dayId: day.id, exercise } });

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: 150 }}>
        {/* No session video for now: room for the back button instead. */}
        <View style={{ height: insets.top + 56 }} />
        <View style={styles.body}>
          <Text style={styles.eyebrow}>
            {t('day.eyebrow', { program: program.title, week: week.number, day: day.dayNumber }).toUpperCase()}
          </Text>
          <Text style={styles.title}>{day.title}</Text>
          <Text style={styles.subtitle}>{day.subtitle}</Text>
          <Text style={styles.meta}>
            {day.minutes
              ? t('day.meta', { minutes: day.minutes, exercises: day.exercises.length, equipment: program.equipment })
              : t('day.meta-no-minutes', { exercises: day.exercises.length, equipment: program.equipment })}
          </Text>
          <Text style={styles.description}>{day.description}</Text>

          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>{t('day.exercises')}</Text>
            <Text style={styles.sectionCount}>{day.exercises.length}</Text>
          </View>
          {day.exercises.length === 0 && <Text style={styles.description}>{t('day.no-exercises')}</Text>}
          {day.exercises.map((e, i) => (
            <ExerciseRow key={`${i}-${e.id}`} title={e.title} meta={dosageOf({ ...e, load: e.load && convertLoad(e.load, units, getLocale()) }, (seconds) => t('day.rest', { time: formatRest(seconds) }))} onPress={() => openPlayer(i)} />
          ))}
        </View>
      </ScrollView>
      <BackButton />
      {!isDone && day.exercises.length > 0 && <CtaBar label={t('day.cta-start')} onPress={() => openPlayer()} />}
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
