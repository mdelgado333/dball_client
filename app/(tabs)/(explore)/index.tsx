// Explore — every program as a grid with the filters on top (Figma · Explore V4).
// First row: product line (Academy / Vert, filled when selected) and format
// (Programas / Cursos, outlined); each pair is one-of. The topic chips only show
// once a line is chosen, with that line's topics. Available programs come first,
// then the full-access banner (non-subscribers, nothing filtered), then
// "Próximamente en DBALL". Coming-soon programs are dimmed cards that can't be opened.
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, LayoutAnimation, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../../components/Icon';
import { Chip, Fade, FilterChip, ProgramGridCard } from '../../../components/ui';
import { useContent } from '../../../context/Content';
import { useSession } from '../../../context/Session';
import { tagsOf, type Program, type ProgramKind, type ProgramLine, type Tag } from '../../../lib/content';
import { colors, fonts } from '../../../constants/theme';

const SEARCH_ROW = 70;
const FILTER_ROW = 48; // 36 chips + 12 below
const TOPIC_ROW = 47;
const HEADER_FADE = 64; // the gradient keeps fading this far below the chips

const LINES: ProgramLine[] = ['academy', 'vert'];
const KINDS: ProgramKind[] = ['program', 'course'];

// Rows appearing or leaving slide the grid instead of making it jump.
const animateLayout = () => LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));

export default function ExploreScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [line, setLine] = useState<ProgramLine | null>(null);
  const [kind, setKind] = useState<ProgramKind | null>(null);
  const [selected, setSelected] = useState<Tag[]>([]);
  const { programs: catalog, status, reload } = useContent();
  const { isSubscriber } = useSession();

  // Programs of the chosen line and format; the topic chips come from these.
  const scoped = useMemo(() => catalog.filter((p) => (!line || p.line === line) && (!kind || p.kind === kind)), [catalog, line, kind]);
  const tags = useMemo(() => (line ? tagsOf(scoped) : []), [line, scoped]);

  // Drop selected topics that no longer apply (another line or format, or a language switch).
  useEffect(() => {
    setSelected((prev) => (prev.every((tag) => tags.includes(tag)) ? prev : prev.filter((tag) => tags.includes(tag))));
  }, [tags]);

  const filtering = selected.length > 0;
  const showTopics = !!line;

  const programs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scoped.filter(
      (p) =>
        selected.every((tag) => p.tags.includes(tag)) &&
        (!q || p.title.toLowerCase().includes(q) || p.summary.toLowerCase().includes(q))
    );
  }, [scoped, query, selected]);

  // Once a filter is active, hide the chips that would leave no results.
  const visibleChips = filtering
    ? tags.filter((tag) => selected.includes(tag) || programs.some((p) => p.tags.includes(tag)))
    : tags;
  const orderedChips = [...selected, ...visibleChips.filter((tag) => !selected.includes(tag))];

  const toggle = (tag: Tag) =>
    setSelected((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]));

  // Tapping the chosen line or format again clears it.
  const chooseLine = (next: ProgramLine) => {
    animateLayout();
    setLine((prev) => (prev === next ? null : next));
  };
  const chooseKind = (next: ProgramKind) => {
    animateLayout();
    setKind((prev) => (prev === next ? null : next));
  };

  const openProgram = (id: string) => router.push({ pathname: '/program/[id]', params: { id } });

  const lineLabel = line && t(`explore.line-${line}`);
  const kindLabel = kind && t(`explore.kind-${kind}`);
  const sectionTitle =
    lineLabel && kindLabel ? t('explore.line-and-kind', { line: lineLabel, kind: kindLabel }) : (lineLabel ?? kindLabel ?? t('explore.all-programs'));
  // Only Vert is on sale, so a subscriber already has everything. Once Academy and
  // the bundle exist, one-line subscribers get a "Pásate a Todo DBALL" upsell here
  // and only bundle subscribers lose the banner.
  const showBanner = !isSubscriber && !line && !kind && !filtering;
  const headerHeight = SEARCH_ROW + FILTER_ROW + (showTopics ? TOPIC_ROW : 0);
  const cardWidth = (width - 32 - 14) / 2;
  const available = programs.filter((p) => !p.comingSoon);
  const soon = programs.filter((p) => p.comingSoon);

  const grid = (list: Program[]) => (
    <View style={styles.grid}>
      {list.map((p) => (
        <ProgramGridCard
          key={p.id}
          title={p.title}
          summary={p.summary}
          summaryShort={p.summaryShort}
          width={cardWidth}
          badge={p.badge}
          comingSoonLabel={p.comingSoon ? t('explore.coming-soon') : undefined}
          launchHint={p.launchHint}
          kindLabel={t(p.kind === 'course' ? 'explore.course' : 'explore.program')}
          imageUrl={p.imageUrl}
          onPress={() => openProgram(p.id)}
        />
      ))}
    </View>
  );

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + headerHeight + 16 }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {status === 'loading' && <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />}
        {status === 'error' && (
          <Pressable onPress={reload} hitSlop={8}>
            <Text style={styles.empty}>{t('explore.load-error')}</Text>
          </Pressable>
        )}
        {status === 'ready' && programs.length === 0 && (
          <>
            <Text style={styles.sectionTitle}>{sectionTitle}</Text>
            <Text style={styles.empty}>{t('explore.no-results')}</Text>
          </>
        )}

        {available.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>{sectionTitle}</Text>
            {grid(available)}
          </>
        )}

        {/* The banner sits between what's out and what's coming. */}
        {showBanner && (
          <View style={styles.banner}>
            <Text style={styles.bannerTitle}>{t('explore.unlock-potential')}</Text>
            <Pressable onPress={() => router.push({ pathname: '/modal', params: { source: 'explore-banner' } })} style={({ pressed }) => [styles.bannerButton, pressed && { opacity: 0.85 }]}>
              <Text style={styles.bannerButtonText}>{t('explore.full-access')}</Text>
            </Pressable>
          </View>
        )}

        {soon.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>{t('explore.coming-soon-title')}</Text>
            {grid(soon)}
          </>
        )}
      </ScrollView>
      {/* Floating header: a soft dark gradient, so the cards still show a little behind
          the search and chips, fading out over HEADER_FADE below them. */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <Fade
          from="rgba(14,14,15,0.9)"
          mid={[(insets.top + headerHeight) / (insets.top + headerHeight + HEADER_FADE), 'rgba(14,14,15,0.6)']}
          to="rgba(14,14,15,0)"
          style={{ bottom: -HEADER_FADE }}
        />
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
        <View style={styles.filters}>
          {LINES.map((l) => (
            <FilterChip key={l} kind="line" label={t(`explore.line-${l}`)} selected={line === l} onPress={() => chooseLine(l)} />
          ))}
          {KINDS.map((k) => (
            <FilterChip key={k} kind="format" label={t(`explore.kind-${k}`)} selected={kind === k} onPress={() => chooseKind(k)} />
          ))}
        </View>
        {showTopics && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
            {orderedChips.map((tag) => (
              <Chip key={tag} label={tag} selected={selected.includes(tag)} onPress={() => toggle(tag)} />
            ))}
          </ScrollView>
        )}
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
  filters: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 12 },
  chips: { gap: 8, paddingHorizontal: 16, paddingBottom: 12 },

  banner: { borderWidth: 1, borderColor: colors.accent, borderRadius: 12, padding: 20, gap: 12, alignItems: 'center' },
  bannerTitle: { fontFamily: fonts.bold, fontSize: 17, color: colors.text, textAlign: 'center' },
  bannerButton: { height: 44, paddingHorizontal: 20, borderRadius: 8, backgroundColor: colors.accent, justifyContent: 'center' },
  bannerButtonText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.onAccent },

  sectionTitle: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  empty: { fontFamily: fonts.regular, fontSize: 14, color: colors.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
});
