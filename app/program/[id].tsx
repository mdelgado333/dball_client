// Programa — usuario gratis / gratis, Día 1 completado / suscriptor (Figma V0 · Programa + Día),
// built with the dark Design System components.
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton, Button, CtaBar, DayRow, DayState, PhotoHero, PlanRow } from '../../components/ui';
import { UnlockSheet } from '../../components/UnlockSheet';
import { useSession } from '../../context/Session';
import { useContent } from '../../context/Content';
import { Day, Program, Week, allDays } from '../../lib/content';
import { colors, fonts } from '../../constants/theme';
import { track } from '../../lib/analytics';
import { useMonthlySubscription } from '../../lib/useMonthlySubscription';
import { PurchaseTerms } from '../../components/PurchaseTerms';

export default function ProgramScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { findProgram, status } = useContent();
  const program = findProgram(id);
  const { t } = useTranslation();
  if (!program || program.comingSoon) {
    return (
      <View style={[styles.screen, styles.center]}>
        {status === 'loading' ? (
          <ActivityIndicator color={colors.accent} />
        ) : (
          <Text style={styles.subtitle}>{t('common.not-found')}</Text>
        )}
      </View>
    );
  }
  return <ProgramDetail program={program} />;
}

function ProgramDetail({ program }: { program: Program }) {
  const insets = useSafeAreaInsets();
  // The cover is square: a taller crop than the card, with more of the picture.
  const { width } = useWindowDimensions();
  const { t } = useTranslation();
  const { hasAccess, completed } = useSession();
  const [sheetOpen, setSheetOpen] = useState(false);
  // Subscribers and buyers of this program see the full plan; everyone else gets Día 1.
  const isSubscriber = hasAccess(program.id);

  const days = useMemo(() => allDays(program), [program]);
  const doneCount = days.filter((d) => completed.has(d.id)).length;
  const nextDay = days.find((d) => !completed.has(d.id));
  const firstDay = days[0];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => track('program-viewed', { program_id: program.id, has_access: isSubscriber, completed_days: doneCount, total_days: days.length }), [program.id]);

  const openDay = (day: Day) => router.push({ pathname: '/day/[id]', params: { id: day.id } });
  const unlock = () => setSheetOpen(true);

  const dayTitle = (d: Day) => t('program.day-title', { n: d.dayNumber, title: d.title });
  // Session length is optional content: without it the row only counts exercises.
  const dayMeta = (d: Day) =>
    d.minutes ? t('program.day-meta', { minutes: d.minutes, exercises: d.exercises.length }) : t('program.day-exercises', { exercises: d.exercises.length });

  const metaKey = program.months.length === 1 ? 'program.meta-one-month' : 'program.meta';
  const meta = t(metaKey, { months: program.months.length, days: program.daysPerWeek, equipment: program.equipment });

  // ---- CTA -----------------------------------------------------------------------
  let cta: { label: string; onPress: () => void };
  if (isSubscriber) {
    if (nextDay) {
      const week = program.months.flatMap((m) => m.weeks).find((w) => w.days.includes(nextDay))!;
      cta = { label: t('program.cta-continue', { week: week.number, day: nextDay.dayNumber }), onPress: () => openDay(nextDay) };
    } else {
      cta = { label: t('program.cta-completed'), onPress: () => {} };
    }
  } else if (completed.has(firstDay.id)) {
    cta = { label: t('program.cta-unlock'), onPress: unlock };
  } else {
    cta = { label: t('program.cta-start-free'), onPress: () => openDay(firstDay) };
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: 150 }}>
        {/* Cover photo where the intro video was; without one, room for the back button. */}
        {program.coverUrl ? (
          <PhotoHero imageUrl={program.coverUrl} height={width} />
        ) : program.imageUrl ? (
          <PhotoHero imageUrl={program.imageUrl} />
        ) : (
          <View style={{ height: insets.top + 56 }} />
        )}
        <View style={styles.body}>
          <Text style={styles.eyebrow}>{t('program.eyebrow', { category: program.category }).toUpperCase()}</Text>
          <Text style={styles.title}>{program.title}</Text>
          <Text style={styles.subtitle}>{program.subtitle}</Text>
          <Text style={styles.meta}>{meta}</Text>
          <Text style={styles.description}>{program.description}</Text>

          {isSubscriber && <ProgressCard program={program} done={doneCount} total={days.length} nextDay={nextDay} />}

          <Text style={styles.sectionTitle}>{t('program.plan')}</Text>

          {isSubscriber ? (
            <SubscriberPlan program={program} completed={completed} nextDay={nextDay} openDay={openDay} dayTitle={dayTitle} dayMeta={dayMeta} />
          ) : (
            <FreePlan
              program={program}
              day1Done={completed.has(firstDay.id)}
              openDay={openDay}
              unlock={unlock}
              dayTitle={dayTitle}
              dayMeta={dayMeta}
            />
          )}
        </View>
      </ScrollView>
      <BackButton />
      <CtaBar label={cta.label} onPress={cta.onPress} />
      <UnlockSheet program={program} visible={sheetOpen} onClose={() => setSheetOpen(false)} />
    </View>
  );
}

// ---- Free user: Mes 1 open, Semana 1 Día 1 free, everything else locked ------------------

function FreePlan(props: {
  program: Program;
  day1Done: boolean;
  openDay: (d: Day) => void;
  unlock: () => void;
  dayTitle: (d: Day) => string;
  dayMeta: (d: Day) => string;
}) {
  const { t } = useTranslation();
  const { program, day1Done, openDay, unlock, dayTitle, dayMeta } = props;
  const monthly = useMonthlySubscription('program-upsell');
  const [month1, ...laterMonths] = program.months;
  const [week1, ...laterWeeks] = month1.weeks;
  const monthDays = month1.weeks.reduce((n, w) => n + w.days.length, 0);

  return (
    <>
      <PlanRow state="current" title={t('program.month', { n: month1.number })} meta={t('program.month-workouts-free', { count: monthDays })} />
      <WeekLabel
        week={week1}
        right={day1Done ? t('program.week-done-count', { done: 1, total: week1.days.length }) : t('program.week-free-count', { total: week1.days.length })}
      />
      {week1.days.map((d, i) => {
        if (i > 0) return <DayRow key={d.id} state="locked" title={dayTitle(d)} meta={dayMeta(d)} onPress={unlock} />;
        return day1Done ? (
          <DayRow key={d.id} state="done" title={dayTitle(d)} meta={d.minutes ? t('program.day-meta-done', { minutes: d.minutes }) : t('program.day-done')} onPress={() => openDay(d)} />
        ) : (
          <DayRow key={d.id} state="free" title={dayTitle(d)} meta={dayMeta(d)} tagLabel={t('program.free')} onPress={() => openDay(d)} />
        );
      })}

      <View style={styles.upsell}>
        <Text style={styles.upsellTitle}>{t('program.upsell-title', { title: program.title })}</Text>
        <Text style={styles.upsellSubtitle}>{t('program.upsell-subtitle')}</Text>
        <Button
          size="sm"
          label={monthly.busy ? t('common.loading') : t('program.upsell-subscribe', { price: monthly.price })}
          onPress={monthly.run}
          style={styles.upsellButton}
        />
        <Button
          variant="secondary"
          size="sm"
          label={t('program.upsell-buy', { price: program.priceOnce })}
          onPress={unlock}
          style={styles.upsellButton}
        />
        <Text style={styles.upsellFootnote}>{t('program.upsell-footnote', { months: program.months.length })}</Text>
        <PurchaseTerms />
      </View>

      {laterWeeks.map((w) => (
        <PlanRow key={w.id} state="locked" title={t('program.week', { n: w.number })} meta={t('program.week-workouts', { count: w.days.length })} onPress={unlock} />
      ))}
      {laterMonths.map((m) => (
        <PlanRow key={m.id} state="locked" title={t('program.month', { n: m.number })} meta={t('program.locked-needs-access')} onPress={unlock} />
      ))}
    </>
  );
}

// ---- Subscriber: every month open to browse; the current month and week start expanded ----

function SubscriberPlan(props: {
  program: Program;
  completed: Set<string>;
  nextDay?: Day;
  openDay: (d: Day) => void;
  dayTitle: (d: Day) => string;
  dayMeta: (d: Day) => string;
}) {
  const { t } = useTranslation();
  const { program, completed, nextDay, openDay, dayTitle, dayMeta } = props;
  const currentMonth = program.months.find((m) => m.weeks.some((w) => nextDay && w.days.includes(nextDay))) ?? program.months[program.months.length - 1];
  const currentWeek = currentMonth.weeks.find((w) => nextDay && w.days.includes(nextDay));
  const [openMonths, setOpenMonths] = useState<Set<string>>(new Set([currentMonth.id]));
  const [openWeeks, setOpenWeeks] = useState<Set<string>>(new Set(currentWeek ? [currentWeek.id] : []));
  const toggle = (setter: React.Dispatch<React.SetStateAction<Set<string>>>) => (id: string) =>
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleMonth = toggle(setOpenMonths);
  const toggleWeek = toggle(setOpenWeeks);

  const weekDone = (w: Week) => w.days.filter((d) => completed.has(d.id)).length;

  // No month locks: every month can be opened; the current one starts open and the
  // next day to do is highlighted.
  return (
    <>
      {program.months.map((m) => {
        const total = m.weeks.reduce((n, w) => n + w.days.length, 0);
        const done = m.weeks.reduce((n, w) => n + weekDone(w), 0);
        const isCurrent = m.id === currentMonth.id;
        const state = done === total ? 'done' : isCurrent ? 'current' : 'available';
        const meta = done === total ? t('program.month-done', { done, total }) : t('program.month-workouts', { count: total });

        return (
          <React.Fragment key={m.id}>
            <PlanRow state={state} title={t('program.month', { n: m.number })} meta={meta} onPress={() => toggleMonth(m.id)} />
            {openMonths.has(m.id) &&
              m.weeks.map((w) => {
                const wDone = weekDone(w);
                if (!openWeeks.has(w.id)) {
                  const finished = wDone === w.days.length;
                  return (
                    <PlanRow
                      key={w.id}
                      state={finished ? 'done' : 'available'}
                      title={t('program.week', { n: w.number })}
                      meta={finished ? t('program.week-done', { done: wDone, total: w.days.length }) : t('program.week-workouts', { count: w.days.length })}
                      onPress={() => toggleWeek(w.id)}
                    />
                  );
                }
                return (
                  <React.Fragment key={w.id}>
                    <WeekLabel week={w} right={t('program.week-progress-count', { done: wDone, total: w.days.length })} onPress={() => toggleWeek(w.id)} />
                    {w.days.map((d) => {
                      const dayState: DayState = completed.has(d.id) ? 'done' : d.id === nextDay?.id ? 'next' : 'todo';
                      return (
                        <DayRow
                          key={d.id}
                          state={dayState}
                          title={dayTitle(d)}
                          meta={dayMeta(d)}
                          nextLabel={t('program.next')}
                          onPress={() => openDay(d)}
                        />
                      );
                    })}
                  </React.Fragment>
                );
              })}
          </React.Fragment>
        );
      })}
    </>
  );
}

// ---- Bits -----------------------------------------------------------------------------

function WeekLabel({ week, right, onPress }: { week: Week; right: string; onPress?: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.weekLabelRow}>
      <Text onPress={onPress} style={styles.weekLabel}>{t('program.week-label', { n: week.number })}</Text>
      <Text style={styles.weekCount}>{right}</Text>
    </View>
  );
}

function ProgressCard({ program, done, total, nextDay }: { program: Program; done: number; total: number; nextDay?: Day }) {
  const { t } = useTranslation();
  const month = program.months.find((m) => m.weeks.some((w) => nextDay && w.days.includes(nextDay))) ?? program.months[program.months.length - 1];
  const week = month.weeks.find((w) => nextDay && w.days.includes(nextDay)) ?? month.weeks[month.weeks.length - 1];
  const pct = Math.round((done / total) * 100);
  return (
    <View style={styles.progress}>
      <View style={styles.progressTop}>
        <Text style={styles.progressPosition}>
          {t('program.progress-position', { month: month.number, months: program.months.length, week: week.number })}
        </Text>
        <Text style={styles.progressPct}>{pct} %</Text>
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${pct}%` }]} />
      </View>
      <Text style={styles.progressCount}>{t('program.progress-count', { done, total })}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 20, paddingTop: 8, gap: 12 },
  eyebrow: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 0.96, color: colors.textMuted },
  title: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 34, color: colors.text },
  subtitle: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 22, color: colors.textSecondary },
  meta: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },
  description: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.textSecondary },
  sectionTitle: { fontFamily: fonts.semibold, fontSize: 18, color: colors.text, marginTop: 4 },

  weekLabelRow: { flexDirection: 'row', alignItems: 'center', paddingTop: 8, paddingHorizontal: 4 },
  weekLabel: { flex: 1, fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 0.72, color: colors.textMuted },
  weekCount: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },

  upsell: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: 14,
    padding: 20,
    gap: 12,
    alignItems: 'center',
  },
  upsellTitle: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  upsellSubtitle: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },
  upsellButton: { alignSelf: 'stretch' },
  upsellFootnote: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },

  progress: { backgroundColor: colors.surface, borderRadius: 14, padding: 14, gap: 10 },
  progressTop: { flexDirection: 'row', justifyContent: 'space-between' },
  progressPosition: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  progressPct: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: colors.surface2, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3, backgroundColor: colors.accent },
  progressCount: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
});
