// Workout player (Figma "V1 · Reproductor de ejercicio · Color"):
//   Ejercicio (serie en curso) -> Descanso -> next set / exercise -> Día completado.
// Opened from Día with "Empezar entrenamiento" (exercise 1) or by tapping an exercise.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, Vibration, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Button, Fade } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { ExerciseLoop } from '../../components/ExerciseLoop';
import { PlayerHeader, ProgressBar, RestRing, SegmentState, SetRow, StatTile, formatClock } from '../../components/workout';
import { useSession } from '../../context/Session';
import { useContent } from '../../context/Content';
import { DayLocation, Exercise as ExerciseItem, allDays, formatRest } from '../../lib/content';
import { colors, fonts } from '../../constants/theme';
import { track } from '../../lib/analytics';
import { convertLoad, useUnits } from '../../lib/units';
import { getLocale } from '../../i18n';

type Phase = 'exercise' | 'rest' | 'done';

interface Summary {
  minutes: number;
  sets: number;
  weekDone: number;
  before: number;
  after: number;
}

const REST_BONUS = 15;

export default function WorkoutScreen() {
  const { dayId, exercise } = useLocalSearchParams<{ dayId: string; exercise?: string }>();
  const { t } = useTranslation();
  const { findDay, status } = useContent();
  const found = findDay(dayId);
  // A day without exercises (content still being written) has nothing to play.
  if (!found || found.day.exercises.length === 0) {
    return (
      <View style={[styles.screen, styles.center]}>
        {status === 'loading' ? (
          <ActivityIndicator color={colors.accent} />
        ) : (
          <Text style={styles.muted}>{t(found ? 'day.no-exercises' : 'common.not-found')}</Text>
        )}
      </View>
    );
  }
  return <Player found={found} startAt={Number(exercise) || 0} />;
}

function Player({ found, startAt }: { found: DayLocation; startAt: number }) {
  const { t } = useTranslation();
  const { completed, completeDay, hasAccess } = useSession();
  const { program, week, day } = found;
  const exercises = day.exercises;
  const last = exercises.length - 1;

  const [phase, setPhase] = useState<Phase>('exercise');
  const [index, setIndex] = useState(Math.min(Math.max(startAt, 0), last));
  // sets finished per exercise index
  const [doneSets, setDoneSets] = useState<number[]>(() => exercises.map(() => 0));
  const [rest, setRest] = useState({ left: 0, total: 0 });
  const [summary, setSummary] = useState<Summary | null>(null);
  const startedAt = useRef(Date.now());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => track('workout-started', { program_id: program.id, day_id: day.id, start_exercise: startAt, exercises: exercises.length }), []);

  const current = exercises[index];
  const segments: SegmentState[] = exercises.map((e, i) =>
    i === index ? 'current' : doneSets[i] >= e.sets ? 'done' : 'todo'
  );
  const headerLabel = t('workout.exercise-of', { current: index + 1, total: exercises.length });

  // ---- flow ----

  const finish = (sets: number[]) => {
    const days = allDays(program);
    const pct = (n: number) => Math.round((n / days.length) * 100);
    const doneBefore = days.filter((d) => completed.has(d.id)).length;
    const alreadyDone = completed.has(day.id);
    const weekDone = week.days.filter((d) => d.id === day.id || completed.has(d.id)).length;
    setSummary({
      minutes: Math.max(1, Math.round((Date.now() - startedAt.current) / 60000)),
      sets: sets.reduce((a, b) => a + b, 0),
      weekDone,
      before: pct(alreadyDone ? doneBefore - 1 : doneBefore),
      after: pct(alreadyDone ? doneBefore : doneBefore + 1),
    });
    const durationSeconds = Math.round((Date.now() - startedAt.current) / 1000);
    track('workout-completed', { program_id: program.id, day_id: day.id, duration_seconds: durationSeconds, sets: sets.reduce((a, b) => a + b, 0), repeat: alreadyDone });
    completeDay(day.id, durationSeconds);
    setPhase('done');
  };

  // After a rest (or with no rest): stay on this exercise if sets remain, else move on.
  const advance = (sets: number[]) => {
    if (sets[index] >= exercises[index].sets && index < last) setIndex(index + 1);
    setPhase('exercise');
  };

  const markSet = () => {
    if (doneSets[index] >= current.sets) {
      // Exercise already complete (reached with the arrows): just move on.
      if (index < last) setIndex(index + 1);
      else finish(doneSets);
      return;
    }
    const next = doneSets.map((n, i) => (i === index ? n + 1 : n));
    setDoneSets(next);
    if (next[index] >= current.sets) track('exercise-completed', { program_id: program.id, day_id: day.id, exercise_id: current.id, exercise_index: index, sets: next[index] });
    if (index === last && next[index] >= current.sets) return finish(next);
    if (current.restSeconds > 0) {
      setRest({ left: current.restSeconds, total: current.restSeconds });
      setPhase('rest');
    } else {
      advance(next);
    }
  };

  // Rest countdown; vibrates and returns to the exercise at 0.
  useEffect(() => {
    if (phase !== 'rest') return;
    if (rest.left <= 0) {
      Vibration.vibrate();
      advance(doneSets);
      return;
    }
    const id = setTimeout(() => setRest((r) => ({ ...r, left: r.left - 1 })), 1000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, rest.left]);

  const close = () => router.back();

  if (phase === 'done' && summary) {
    return <Completed found={found} summary={summary} isSubscriber={hasAccess(program.id)} />;
  }

  if (phase === 'rest') {
    const setsLeft = doneSets[index] < current.sets;
    const upNext = setsLeft ? current : exercises[index + 1];
    const upNextSet = setsLeft ? doneSets[index] + 1 : doneSets[index + 1] + 1;
    return (
      <Rest
        segments={segments}
        headerLabel={headerLabel}
        left={rest.left}
        total={rest.total}
        upNext={upNext}
        upNextSet={upNextSet}
        onAdd={() => setRest((r) => ({ left: r.left + REST_BONUS, total: r.total + REST_BONUS }))}
        onSkip={() => advance(doneSets)}
        onClose={close}
      />
    );
  }

  return (
    <Exercise
      exercise={current}
      position={index}
      total={exercises.length}
      segments={segments}
      headerLabel={headerLabel}
      setsDone={doneSets[index]}
      onDone={markSet}
      onPrev={index > 0 ? () => setIndex(index - 1) : undefined}
      onNext={index < last ? () => setIndex(index + 1) : undefined}
      onClose={close}
    />
  );
}

// ---- Ejercicio — serie en curso ---------------------------------------------------------

function Exercise({ exercise, position, total, segments, headerLabel, setsDone, onDone, onPrev, onNext, onClose }: {
  exercise: ExerciseItem;
  position: number;
  total: number;
  segments: SegmentState[];
  headerLabel: string;
  setsDone: number;
  onDone: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [playing, setPlaying] = useState(false);
  const { width } = useWindowDimensions();
  const units = useUnits();
  const load = exercise.load && convertLoad(exercise.load, units, getLocale());
  const allDone = setsDone >= exercise.sets;

  // Reset the demo when switching exercise.
  useEffect(() => setPlaying(false), [exercise.id]);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }}>
        {/* The loops are square (1:1). Vertical clips come with black side bands, so
            the box is black too and the bands don't show where they end. */}
        <Pressable
          onPress={exercise.loopUrl ? undefined : () => setPlaying((p) => !p)}
          disabled={!!exercise.loopUrl}
          style={[styles.demo, exercise.loopUrl && styles.demoLoop, exercise.loopUrl && { height: Math.round(width) }]}
        >
          {exercise.loopUrl && <ExerciseLoop url={exercise.loopUrl} />}
          {!exercise.loopUrl && !playing && (
            <View style={styles.demoPlay}>
              <Icon name="play-22" size={22} color={colors.onAccent} />
            </View>
          )}
          <View style={styles.demoFooter}>
            <View style={styles.pill}>
              <Text style={styles.pillText}>{t('workout.demo-label')}</Text>
            </View>
            {/* Only exercises with a tutorial in Supabase get the button, so tutorials
                can be added after release without a new build. */}
            {exercise.tutorialUrl && (
              <Pressable onPress={() => router.push(`/tutorial/${exercise.id}`)} style={[styles.pill, styles.pillAccent]} hitSlop={6}>
                <Icon name="play-12" size={12} color={colors.onAccent} />
                <Text style={[styles.pillText, styles.pillAccentText]}>
                  {exercise.tutorialLength
                    ? t('workout.watch-tutorial', { length: exercise.tutorialLength })
                    : t('workout.watch-tutorial-short')}
                </Text>
              </Pressable>
            )}
          </View>
        </Pressable>

        <View style={styles.body}>
          <Text style={styles.eyebrow}>{t('workout.exercise-of', { current: position + 1, total }).toUpperCase()}</Text>
          <Text style={styles.title}>{exercise.title}</Text>
          {!!exercise.reps && (
            <Text style={styles.summary}>
              {exercise.restSeconds
                ? t('workout.summary-rest', { count: exercise.sets, reps: exercise.reps, time: formatRest(exercise.restSeconds) })
                : t('workout.summary', { count: exercise.sets, reps: exercise.reps })}
            </Text>
          )}
          {!!load && (
            <View style={styles.load}>
              <Text style={styles.loadText}>{load}</Text>
            </View>
          )}

          <View style={styles.sets}>
            {Array.from({ length: exercise.sets }, (_, i) => {
              const state = i < setsDone ? 'done' : i === setsDone ? 'now' : 'todo';
              return (
                <SetRow
                  key={i}
                  state={state}
                  title={t('workout.set', { n: i + 1 })}
                  meta={exercise.reps}
                  rightLabel={state === 'done' ? t('workout.set-done') : state === 'now' ? t('workout.set-now') : undefined}
                />
              );
            })}
          </View>

          <Text style={styles.cuesTitle}>{t('workout.cues')}</Text>
          <Text style={styles.cues}>{exercise.cues.map((c) => `· ${c}`).join('\n')}</Text>
        </View>
      </ScrollView>

      <PlayerHeader segments={segments} label={headerLabel} onClose={onClose} />

      <View style={[styles.ctaBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Fade from="rgba(14,14,15,0)" mid={[0.3, colors.bg]} to={colors.bg} />
        <Pressable onPress={onPrev} disabled={!onPrev} style={[styles.navButton, !onPrev && styles.disabled]}>
          <Icon name="chevron-left-22" size={22} color={colors.text} />
        </Pressable>
        <Button
          label={allDone ? t('workout.next-exercise') : t('workout.cta-set-done', { n: setsDone + 1 })}
          onPress={onDone}
          style={{ flex: 1 }}
        />
        <Pressable onPress={onNext} disabled={!onNext} style={[styles.navButton, !onNext && styles.disabled]}>
          <Icon name="chevron-right" size={18} color={colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

// ---- Descanso — entre series --------------------------------------------------------------

function Rest({ segments, headerLabel, left, total, upNext, upNextSet, onAdd, onSkip, onClose }: {
  segments: SegmentState[];
  headerLabel: string;
  left: number;
  total: number;
  upNext: ExerciseItem;
  upNextSet: number;
  onAdd: () => void;
  onSkip: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const units = useUnits();
  const upNextLoad = upNext.load && convertLoad(upNext.load, units, getLocale());
  return (
    <View style={[styles.screen, { paddingTop: insets.top + 103, paddingHorizontal: 20, alignItems: 'center' }]}>
      <PlayerHeader segments={segments} label={headerLabel} onClose={onClose} />
      <Text style={styles.restLabel}>{t('workout.rest').toUpperCase()}</Text>
      <RestRing fraction={total ? left / total : 0}>
        <Text style={styles.restTime}>{formatClock(left)}</Text>
        <Text style={styles.restOf}>{t('workout.rest-of', { total: formatClock(total) })}</Text>
      </RestRing>

      <View style={styles.restButtons}>
        <Button variant="secondary" label={t('workout.rest-add')} onPress={onAdd} style={styles.restButton} />
        <Button variant="secondary" label={t('workout.rest-skip')} onPress={onSkip} style={styles.restButton} />
      </View>

      <View style={styles.upNext}>
        <View style={styles.thumb} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.upNextEyebrow}>{t('workout.up-next').toUpperCase()}</Text>
          <Text style={styles.upNextTitle} numberOfLines={1}>
            {t('workout.up-next-title', { n: upNextSet, total: upNext.sets, exercise: upNext.title })}
          </Text>
          <Text style={styles.muted}>{[upNext.reps, upNextLoad].filter(Boolean).join(' · ')}</Text>
        </View>
      </View>

      <Text style={[styles.muted, { marginTop: 20, textAlign: 'center' }]}>{t('workout.rest-hint')}</Text>
    </View>
  );
}

// ---- Día completado ---------------------------------------------------------------------------

function Completed({ found, summary, isSubscriber }: {
  found: DayLocation;
  summary: Summary;
  isSubscriber: boolean;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { program, week, day } = found;

  // Free users only have Día 1, so "Siguiente" only shows with full access to the program.
  const nextDay = useMemo(() => {
    const days = allDays(program);
    return days[days.findIndex((d) => d.id === day.id) + 1];
  }, [program, day.id]);
  const showNext = isSubscriber && nextDay;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 93, paddingHorizontal: 20 }]}>
      <View style={styles.check}>
        <Text style={styles.checkText}>✓</Text>
      </View>
      <Text style={styles.doneTitle}>{t('workout.completed-title', { n: day.dayNumber })}</Text>
      <Text style={styles.doneSubtitle}>
        {t('workout.completed-subtitle', { program: program.title, week: week.number, day: day.title })}
      </Text>

      <View style={styles.stats}>
        <StatTile value={t('workout.stat-time-value', { minutes: summary.minutes })} label={t('workout.stat-time')} />
        <StatTile value={String(day.exercises.length)} label={t('workout.stat-exercises')} />
        <StatTile value={String(summary.sets)} label={t('workout.stat-sets')} />
      </View>

      <View style={styles.weekCard}>
        <View style={styles.weekRow}>
          <Text style={styles.weekText}>{t('workout.week', { n: week.number })}</Text>
          <Text style={styles.weekText}>{`${summary.weekDone}/${week.days.length}`}</Text>
        </View>
        <ProgressBar fraction={summary.weekDone / week.days.length} />
        <Text style={styles.muted}>{t('workout.program-progress', { before: summary.before, after: summary.after })}</Text>
      </View>

      {showNext && (
        <Pressable onPress={() => router.replace(`/day/${nextDay.id}`)} style={styles.nextCard}>
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={styles.upNextEyebrow}>{t('workout.next').toUpperCase()}</Text>
            <Text style={styles.upNextTitle}>
              {t('workout.next-day', { n: nextDay.dayNumber, title: nextDay.title, minutes: nextDay.minutes })}
            </Text>
          </View>
          <Icon name="chevron-right" size={18} color={colors.text} />
        </Pressable>
      )}

      <View style={[styles.ctaBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Button label={t('workout.back-to-program')} onPress={() => router.dismissTo(`/program/${program.id}`)} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  muted: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },

  demo: { height: 360, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  demoLoop: { backgroundColor: '#000' },
  demoPlay: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  demoFooter: { position: 'absolute', left: 20, right: 20, bottom: 14, flexDirection: 'row', justifyContent: 'space-between' },
  pill: { height: 26, borderRadius: 13, paddingHorizontal: 10, backgroundColor: colors.surface2, flexDirection: 'row', alignItems: 'center', gap: 6 },
  pillText: { fontFamily: fonts.medium, fontSize: 12, color: colors.text },
  pillAccent: { backgroundColor: colors.accent, borderWidth: 1, borderColor: colors.border },
  pillAccentText: { fontFamily: fonts.semibold, color: colors.onAccent },

  body: { paddingHorizontal: 20, paddingTop: 20 },
  eyebrow: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textMuted },
  title: { fontFamily: fonts.bold, fontSize: 28, color: colors.text, marginTop: 5 },
  summary: { fontFamily: fonts.regular, fontSize: 14, color: colors.textSecondary, marginTop: 4 },
  load: { alignSelf: 'flex-start', marginTop: 10, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: colors.accentTint },
  loadText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.accent },
  sets: { gap: 8, marginTop: 17 },
  cuesTitle: { fontFamily: fonts.semibold, fontSize: 16, color: colors.text, marginTop: 18 },
  cues: { fontFamily: fonts.regular, fontSize: 14, color: colors.textSecondary, marginTop: 7 },

  ctaBar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 40, paddingHorizontal: 20, flexDirection: 'row', gap: 12 },
  navButton: { width: 52, height: 52, borderRadius: 12, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.4 },

  restLabel: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted, marginBottom: 18 },
  restTime: { fontFamily: fonts.bold, fontSize: 64, color: colors.text },
  restOf: { fontFamily: fonts.regular, fontSize: 14, color: colors.textMuted, marginTop: -4 },
  restButtons: { flexDirection: 'row', gap: 12, marginTop: 28, alignSelf: 'stretch' },
  restButton: { flex: 1, backgroundColor: colors.surface2, borderWidth: 0 },
  upNext: {
    alignSelf: 'stretch',
    height: 96,
    marginTop: 36,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 11,
    gap: 12,
  },
  thumb: { width: 72, height: 72, borderRadius: 10, backgroundColor: colors.surface2 },
  upNextEyebrow: { fontFamily: fonts.semibold, fontSize: 11, color: colors.textMuted },
  upNextTitle: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },

  check: { width: 100, height: 100, borderRadius: 50, backgroundColor: colors.accent, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  checkText: { fontFamily: fonts.bold, fontSize: 48, color: colors.onAccent },
  doneTitle: { fontFamily: fonts.bold, fontSize: 28, color: colors.text, textAlign: 'center', marginTop: 28 },
  doneSubtitle: { fontFamily: fonts.regular, fontSize: 14, color: colors.textSecondary, textAlign: 'center', marginTop: 6 },
  stats: { flexDirection: 'row', gap: 10, marginTop: 27 },
  weekCard: {
    marginTop: 20,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 15,
    gap: 12,
  },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between' },
  weekText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  nextCard: {
    marginTop: 16,
    height: 62,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
  },
});
