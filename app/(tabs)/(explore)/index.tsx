// Explore — every program as a grid with the filter chips on top (Figma · Explore).
// The full-access banner sits above the list. Coming-soon programs show as dimmed
// cards that can't be opened.
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../../components/Icon';
import { Chip, Fade, ProgramGridCard } from '../../../components/ui';
import { useContent } from '../../../context/Content';
import type { Tag } from '../../../lib/content';
import { colors, fonts } from '../../../constants/theme';

const HEADER_HEIGHT = 117; // search row 70 + chips 47

export default function ExploreScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [selected, setSelected] = useState<Tag[]>([]);
  const { programs: catalog, tags, status, reload } = useContent();

  // Tags are translated: drop selected chips that no longer exist (e.g. after a language switch).
  useEffect(() => {
    setSelected((prev) => (prev.every((tag) => tags.includes(tag)) ? prev : prev.filter((tag) => tags.includes(tag))));
  }, [tags]);

  const filtering = selected.length > 0;

  const programs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter(
      (p) =>
        selected.every((tag) => p.tags.includes(tag)) &&
        (!q || p.title.toLowerCase().includes(q) || p.summary.toLowerCase().includes(q))
    );
  }, [catalog, query, selected]);

  // Once a filter is active, hide the chips that would leave no results.
  const visibleChips = filtering
    ? tags.filter((tag) => selected.includes(tag) || programs.some((p) => p.tags.includes(tag)))
    : tags;
  const orderedChips = [...selected, ...visibleChips.filter((tag) => !selected.includes(tag))];

  const toggle = (tag: Tag) =>
    setSelected((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]));

  const openProgram = (id: string) => router.push({ pathname: '/program/[id]', params: { id } });

  const sectionTitle = filtering ? t('explore.programs-of', { filters: selected.join(' ') }) : t('explore.all-programs');
  const cardWidth = (width - 32 - 14) / 2;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + HEADER_HEIGHT + 16 }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>{t('explore.unlock-potential')}</Text>
          <Pressable onPress={() => router.push({ pathname: '/modal', params: { source: 'explore-banner' } })} style={({ pressed }) => [styles.bannerButton, pressed && { opacity: 0.85 }]}>
            <Text style={styles.bannerButtonText}>{t('explore.full-access')}</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>{sectionTitle}</Text>

        {status === 'loading' && <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />}
        {status === 'error' && (
          <Pressable onPress={reload} hitSlop={8}>
            <Text style={styles.empty}>{t('explore.load-error')}</Text>
          </Pressable>
        )}
        {status === 'ready' && programs.length === 0 && <Text style={styles.empty}>{t('explore.no-results')}</Text>}

        <View style={styles.grid}>
          {programs.map((p) => (
            <ProgramGridCard
              key={p.id}
              title={p.title}
              summary={p.summary}
              summaryShort={p.summaryShort}
              width={cardWidth}
              badge={p.badge}
              comingSoonLabel={p.comingSoon ? t('explore.coming-soon') : undefined}
              launchHint={p.launchHint}
              onPress={() => openProgram(p.id)}
            />
          ))}
        </View>
      </ScrollView>

      {/* Floating header: search + chips over a fade, as in the Figma frame. */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <Fade from="rgba(14,14,15,0.85)" mid={[0.6, 'rgba(14,14,15,0.55)']} to="rgba(14,14,15,0)" />
        <View style={styles.searchRow}>
          <View style={[styles.search, focused && styles.searchFocused]}>
            <Icon name="search" size={18} color={colors.textMuted} />
            <TextInput
              style={styles.searchInput}
              placeholder={t('explore.search-placeholder')}
              placeholderTextColor={colors.textMuted}
              selectionColor={colors.accent}
              value={query}
              onChangeText={setQuery}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              returnKeyType="search"
            />
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
          {orderedChips.map((tag) => (
            <Chip key={tag} label={tag} selected={selected.includes(tag)} onPress={() => toggle(tag)} />
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 16, paddingBottom: 32, gap: 16 },

  header: { position: 'absolute', top: 0, left: 0, right: 0 },
  searchRow: { height: 70, justifyContent: 'center', paddingHorizontal: 16 },
  search: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 22,
    paddingHorizontal: 14,
  },
  searchFocused: { borderWidth: 1.5, borderColor: colors.accent },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.text, paddingHorizontal: 2 },
  chips: { gap: 8, paddingHorizontal: 16, paddingBottom: 12 },

  banner: { borderWidth: 1, borderColor: colors.accent, borderRadius: 12, padding: 20, gap: 12, alignItems: 'center' },
  bannerTitle: { fontFamily: fonts.bold, fontSize: 17, color: colors.text, textAlign: 'center' },
  bannerButton: { height: 44, paddingHorizontal: 20, borderRadius: 8, backgroundColor: colors.accent, justifyContent: 'center' },
  bannerButtonText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.onAccent },

  sectionTitle: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  empty: { fontFamily: fonts.regular, fontSize: 14, color: colors.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
});
