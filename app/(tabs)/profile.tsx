// Perfil (Figma "V1 · Perfil · Color"): suscriptor and usuario gratis.
// Identity -> upsell (free) -> Tu progreso -> Esta semana (subscriber) -> Mis programas -> Cuenta.
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { getLocale } from '../../i18n';
import { BlurEdge, Button } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { ListGroup, ListRow, Pill, SectionTitle, StatCard } from '../../components/profile';
import { ProgressBar } from '../../components/workout';
import { UnlockSheet } from '../../components/UnlockSheet';
import { useSession } from '../../context/Session';
import { useContent } from '../../context/Content';
import { usePurchases } from '../../context/Purchases';
import type { Program } from '../../lib/content';
import {
  ProgramProgress,
  ThisWeek,
  activePrograms,
  finishedPrograms,
  formatDuration,
  streakDays,
  thisWeek,
  totals,
} from '../../lib/progress';
import { useAccount } from '../../lib/useAccount';
import { colors, fonts } from '../../constants/theme';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const account = useAccount();
  const { isSubscriber, hasAccess, completed, completions } = useSession();
  const { programs } = useContent();
  const { activePlan } = usePurchases();
  const [unlocking, setUnlocking] = useState<Program | null>(null);

  const stats = totals(programs, completions);
  const active = activePrograms(programs, completed);
  const week = isSubscriber && active[0] ? thisWeek(active[0], completed) : undefined;
  // activePlan is missing only with the development-build switch (no RevenueCat).
  const planName = t(`paywall.plan-${activePlan?.planId ?? 'monthly'}`);
  const renewsOn = activePlan?.expiresAt?.toLocaleDateString(getLocale(), { day: 'numeric', month: 'short' }) ?? '—';
  const streak = streakDays(completions);

  const duration = (minutes: number) => {
    const d = formatDuration(minutes);
    return d.hours ? t('profile.hours-minutes', d) : t('profile.minutes', { minutes: d.minutes });
  };

  const finished = finishedPrograms(programs, completions);
  const openPaywall = () => router.push({ pathname: '/modal', params: { source: 'profile-upsell' } });

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.body, { paddingTop: insets.top + 17 }]}>
        <Text style={styles.title}>{t('profile.title')}</Text>

        <View style={styles.identity}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{account.initials}</Text>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.name} numberOfLines={1}>{account.name}</Text>
            <Text style={styles.muted}>{t('profile.member-since', { date: account.memberSince })}</Text>
            {isSubscriber ? (
              <Pill tone="accent" label={t('profile.plan-subscriber', { plan: planName })} />
            ) : (
              <Pill tone="outline" label={t('profile.plan-free')} />
            )}
          </View>
        </View>

        {!isSubscriber && (
          <View style={styles.upsell}>
            <Text style={styles.upsellTitle}>{t('profile.upsell-title')}</Text>
            <Text style={styles.muted}>{t('profile.upsell-text')}</Text>
            <Button label={t('profile.upsell-cta')} onPress={openPaywall} />
          </View>
        )}

        <SectionTitle title={t('profile.progress')} />
        <View style={styles.stats}>
          <View style={styles.statsRow}>
            <StatCard value={t('profile.streak', { count: streak })} label={t('profile.streak-label')} />
            <StatCard value={String(stats.workouts)} label={t('profile.workouts-label')} />
          </View>
          <View style={styles.statsRow}>
            <StatCard value={duration(stats.minutes)} label={t('profile.total-time-label')} />
            <StatCard value={duration(stats.average)} label={t('profile.average-label')} />
          </View>
        </View>

        {week && <WeekCard week={week} />}

        {(active.length > 0 || finished.length > 0) && (
          <>
            <SectionTitle title={t('profile.my-programs')} />
            {active.map((p) =>
              hasAccess(p.program.id) ? (
                <ActiveProgramCard key={p.program.id} progress={p} />
              ) : (
                <FreeProgramCard key={p.program.id} progress={p} onUnlock={() => setUnlocking(p.program)} />
              )
            )}
            {finished.map(({ program, finishedAt, days }) => {
              const date = finishedAt.toLocaleDateString(getLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
              return (
                <View key={program.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Icon name="thumb-56" size={56} color={colors.borderStrong} color2={colors.surface2} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={styles.cardTitle}>{program.title}</Text>
                      <Text style={styles.muted}>{t('profile.program-finished', { date, days })}</Text>
                    </View>
                    <Pill tone="success" label={t('profile.done-tag')} />
                  </View>
                </View>
              );
            })}
          </>
        )}

        <SectionTitle title={t('profile.account')} />
        <ListGroup>
          <ListRow
            icon="subscription"
            title={t('profile.subscription')}
            subtitle={
              isSubscriber
                ? t('profile.subscription-active', { plan: planName, date: renewsOn })
                : t('profile.subscription-none')
            }
            onPress={isSubscriber ? () => router.push('/subscription') : openPaywall}
          />
          <ListRow icon="settings" title={t('profile.settings')} subtitle={t('profile.settings-hint')} onPress={() => router.push('/settings')} />
          <ListRow icon="help" title={t('profile.help')} subtitle={t('profile.help-hint')} />
        </ListGroup>
      </ScrollView>
      <BlurEdge towards="bottom" style={styles.bottomEdge} />

      {unlocking && <UnlockSheet program={unlocking} visible onClose={() => setUnlocking(null)} />}
    </View>
  );
}

// ---- Esta semana -----------------------------------------------------------------------

function WeekCard({ week }: { week: ThisWeek }) {
  const { t } = useTranslation();
  return (
    <View style={[styles.card, { gap: 12 }]}>
      <View style={styles.weekHead}>
        <Text style={styles.weekTitle}>{t('profile.week-count', { done: week.done, total: week.total })}</Text>
        <Text style={styles.small}>{t('profile.week-program', { program: week.program.title, week: week.week.number })}</Text>
      </View>
      <View style={styles.dots}>
        {week.dots.map((d) => (
          <View key={d.label} style={styles.dotCol}>
            <Text style={styles.dotLabel}>{d.label}</Text>
            <View
              style={[
                styles.dot,
                d.state === 'done' && { backgroundColor: colors.accent },
                d.state === 'today' && styles.dotToday,
              ]}
            >
              {d.state === 'done' && <Icon name="check-small" size={16} color={colors.onAccent} />}
            </View>
          </View>
        ))}
      </View>
      <Text style={[styles.small, { fontSize: 11 }]}>{t('profile.week-legend')}</Text>
    </View>
  );
}

// ---- Mis programas ------------------------------------------------------------------------

function ActiveProgramCard({ progress }: { progress: ProgramProgress }) {
  const { t } = useTranslation();
  const { program, next, fraction } = progress;
  const weekInMonth = next ? next.week.number - (next.month.number - 1) * next.month.weeks.length : 0;
  return (
    <View style={[styles.card, { gap: 14 }]}>
      <View style={styles.cardTop}>
        <Icon name="thumb-56" size={56} color={colors.borderStrong} color2={colors.surface2} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.cardTitle}>{program.title}</Text>
          {next && (
            <Text style={styles.muted}>
              {t('profile.program-next', { month: next.month.number, week: weekInMonth, day: next.day.dayNumber })}
            </Text>
          )}
        </View>
      </View>
      <View style={styles.progressRow}>
        <View style={{ flex: 1 }}>
          <ProgressBar fraction={fraction} height={6} />
        </View>
        <Text style={styles.progressText}>{`${Math.round(fraction * 100)} %`}</Text>
      </View>
      {next && (
        <Button label={t('profile.program-continue', { day: next.day.dayNumber })} onPress={() => router.push(`/day/${next.day.id}`)} />
      )}
    </View>
  );
}

function FreeProgramCard({ progress, onUnlock }: { progress: ProgramProgress; onUnlock: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={[styles.card, { gap: 14 }]}>
      <View style={styles.cardTop}>
        <Icon name="thumb-56" size={56} color={colors.borderStrong} color2={colors.surface2} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.cardTitle}>{progress.program.title}</Text>
          <Text style={styles.muted}>{t('profile.program-free-done')}</Text>
        </View>
      </View>
      <View style={styles.progressRow}>
        <View style={{ flex: 1 }}>
          <ProgressBar fraction={progress.fraction} height={6} />
        </View>
        <Text style={styles.progressText}>{`${progress.done} / ${progress.total}`}</Text>
      </View>
      <Button variant="secondary" label={t('profile.program-unlock')} onPress={onUnlock} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  bottomEdge: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  body: { paddingHorizontal: 20, paddingBottom: 40, gap: 20 },
  title: { fontFamily: fonts.bold, fontSize: 28, color: colors.text },
  muted: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },
  small: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },

  identity: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.accentTint, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: fonts.semibold, fontSize: 24, color: colors.accent },
  name: { fontFamily: fonts.bold, fontSize: 22, color: colors.text },

  upsell: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.accent, borderRadius: 14, padding: 20, gap: 10 },
  upsellTitle: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },

  stats: { gap: 10 },
  statsRow: { flexDirection: 'row', gap: 10 },

  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 16 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardTitle: { fontFamily: fonts.semibold, fontSize: 16, color: colors.text },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  progressText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textSecondary },

  weekHead: { flexDirection: 'row', alignItems: 'center' },
  weekTitle: { flex: 1, fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  dots: { flexDirection: 'row', justifyContent: 'space-between' },
  dotCol: { alignItems: 'center', gap: 6 },
  dotLabel: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
  dot: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  dotToday: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.accent, borderStyle: 'dashed' },
});
