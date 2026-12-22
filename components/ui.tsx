// Components from the Figma "🎨 Design System" page (Components · Program) plus the
// Explore/Paywall building blocks. Styles map 1:1 to the Figma tokens in constants/theme.

import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, ViewStyle, StyleProp } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from './Icon';
import { colors, fonts } from '../constants/theme';

// ---- Fade (vertical gradient) -------------------------------------------------

// react-native-svg ignores the alpha of an rgba() stopColor (a "transparent" stop
// paints solid), so split it into a colour plus stopOpacity.
function stop(color: string): { stopColor: string; stopOpacity: number } {
  const m = color.match(/^rgba\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*\)$/);
  return m ? { stopColor: `rgb(${m[1]}, ${m[2]}, ${m[3]})`, stopOpacity: Number(m[4]) } : { stopColor: color, stopOpacity: 1 };
}

export function Fade({ from, to, mid, style }: { from: string; to: string; mid?: [number, string]; style?: StyleProp<ViewStyle> }) {
  const id = React.useId().replace(/:/g, '');
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            {[
              <Stop key="from" offset="0" {...stop(from)} />,
              ...(mid ? [<Stop key="mid" offset={mid[0]} {...stop(mid[1])} />] : []),
              <Stop key="to" offset="1" {...stop(to)} />,
            ]}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

// Blur that eases off in steps away from a bar, so content scrolling under it has no
// hard edge. `towards` is the side where the bar is (and the blur is strongest).
export const BLUR = 40;
export function BlurEdge({
  towards,
  height = 32,
  steps = 4,
  style,
}: {
  towards: 'top' | 'bottom';
  height?: number;
  /** More, thinner steps read as a smoother fade. */
  steps?: number;
  style?: StyleProp<ViewStyle>;
}) {
  // Strongest next to the bar, easing to nothing: n/(n+1) … 1/(n+1) of BLUR.
  const levels = Array.from({ length: steps }, (_, i) => (steps - i) / (steps + 1));
  if (towards === 'bottom') levels.reverse();
  return (
    <View pointerEvents="none" style={[{ height }, style]}>
      {levels.map((k) => (
        <BlurView key={k} intensity={BLUR * k} tint="dark" style={{ flex: 1 }} />
      ))}
    </View>
  );
}

// ---- Button (Style=Primary | Secondary) ---------------------------------------

export function Button({ label, onPress, variant = 'primary', size = 'md', style }: {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary';
  /** sm = the 46 px / 15 px buttons inside the upsell card. */
  size?: 'md' | 'sm';
  style?: StyleProp<ViewStyle>;
}) {
  const secondary = variant === 'secondary';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.button, size === 'sm' && s.buttonSmall, secondary ? s.buttonSecondary : s.buttonPrimary, pressed && s.pressed, style]}
    >
      <Text style={[s.buttonLabel, size === 'sm' && { fontSize: 15 }, { color: secondary ? colors.text : colors.onAccent }]}>{label}</Text>
    </Pressable>
  );
}

// ---- Tag ------------------------------------------------------------------------

// Figma "Tag": accent = highlighted state (Gratis, Más popular); neutral = informative,
// not actionable, with an optional 14 px icon; glass = the same over a photo,
// translucent with the image blurred behind it (HOME / GYM, PROGRAMA / CURSO, PRÓXIMAMENTE).
export function Tag({ label, tone = 'accent', icon }: { label: string; tone?: 'accent' | 'neutral' | 'glass'; icon?: IconName }) {
  const neutral = tone !== 'accent';
  const glass = tone === 'glass';
  return (
    <View style={[s.tag, neutral && s.tagNeutral, glass && s.tagGlass]}>
      {glass && <BlurView intensity={24} tint="dark" style={StyleSheet.absoluteFill} />}
      {icon && <Icon name={icon} size={14} color={glass ? colors.text : colors.textSecondary} />}
      <Text style={[s.tagLabel, neutral && s.tagLabelNeutral, glass && { color: colors.text }]}>{label}</Text>
    </View>
  );
}

// ---- Chip (Explore filters) ------------------------------------------------------

// Topic chip (Figma "Topic chip"): selected is the soft accent tint, the lightest of
// Explore's three filter rows.
export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={[s.chip, selected && s.chipSelected]}
    >
      <Text style={[s.chipLabel, selected && { color: colors.accent }]}>{label}</Text>
      {selected && <Icon name="close" size={14} color={colors.accent} />}
    </Pressable>
  );
}

// Line chip (Figma "Line chip"): the first filter row in Explore. A product line
// (Academy / Vert) selects filled; a format (Programas / Cursos) selects with an
// accent border, so the two pairs read apart in one colour.
export function FilterChip({
  label,
  kind,
  selected,
  onPress,
}: {
  label: string;
  kind: 'line' | 'format';
  selected?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={[s.filterChip, selected && (kind === 'line' ? s.filterChipFilled : s.filterChipOutlined)]}
    >
      <Text
        numberOfLines={1}
        style={[s.filterChipLabel, selected && { color: kind === 'line' ? colors.onAccent : colors.accent }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

// ---- Back button ---------------------------------------------------------------

export function BackButton() {
  const insets = useSafeAreaInsets();
  return (
    <Pressable onPress={() => router.back()} style={[s.back, { top: insets.top + 6 }]} hitSlop={8}>
      <Icon name="chevron-left" size={22} color={colors.text} />
    </Pressable>
  );
}

// ---- Photo hero -----------------------------------------------------------------

// Cover photo at the top of a program (no intro video in the MVP). Fades into the
// page so the title reads right under it.
export function PhotoHero({ imageUrl, height = 280 }: { imageUrl: string; height?: number }) {
  return (
    <View style={[s.hero, { height }]}>
      <Image testID="photo-hero" source={{ uri: imageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
      <Fade from="rgba(14,14,15,0)" to={colors.bg} style={{ top: height * 0.6 }} />
    </View>
  );
}

// ---- Fixed CTA bar ----------------------------------------------------------------

export function CtaBar({ label, onPress }: { label: string; onPress?: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.ctaBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
      {/* Starts above the bar and reaches solid at the button, so content fades out under it. */}
      <Fade from="rgba(14,14,15,0)" mid={[0.5, colors.bg]} to={colors.bg} style={{ top: -32 }} />
      <Button label={label} onPress={onPress} />
    </View>
  );
}

// ---- Day row (State=Free | Next | Done | Todo | Locked) ----------------------------

export type DayState = 'free' | 'next' | 'done' | 'todo' | 'locked';

export function DayRow({ state, title, meta, tagLabel, nextLabel, onPress }: {
  state: DayState;
  title: string;
  meta: string;
  tagLabel?: string;
  nextLabel?: string;
  onPress?: () => void;
}) {
  const locked = state === 'locked';
  return (
    <Pressable onPress={onPress} style={[s.dayRow, state === 'next' && s.dayRowNext]}>
      <View
        style={[
          s.dayStatus,
          (state === 'free' || state === 'next') && { backgroundColor: colors.accent },
          state === 'done' && { backgroundColor: colors.accentTint },
          state === 'locked' && { backgroundColor: colors.surface2 },
          state === 'todo' && s.dayStatusTodo,
        ]}
      >
        {(state === 'free' || state === 'next') && <Icon name="play" size={14} color={colors.onAccent} />}
        {state === 'done' && <Icon name="check-small" size={16} color={colors.accent} />}
        {locked && <Icon name="lock" size={14} color={colors.textMuted} />}
      </View>
      <View style={s.rowText}>
        <Text
          numberOfLines={1}
          style={[s.dayTitle, state === 'done' && { color: colors.textSecondary }, locked && { color: colors.textMuted }]}
        >
          {title}
        </Text>
        <Text numberOfLines={1} style={s.rowMeta}>{meta}</Text>
      </View>
      {(state === 'done' || state === 'todo') && <Icon name="chevron-right" size={18} color={colors.textMuted} />}
      {state === 'free' && tagLabel && <Tag label={tagLabel} />}
      {state === 'next' && nextLabel && <Text style={s.nextLabel}>{nextLabel}</Text>}
    </Pressable>
  );
}

// ---- Plan row (State=Done | Current | Available | Locked) ------------------------

export type PlanState = 'done' | 'current' | 'available' | 'locked';

export function PlanRow({ state, title, meta, onPress }: { state: PlanState; title: string; meta: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.planRow, state === 'current' && s.planRowCurrent]}>
      <View style={[s.rowText, { gap: 3 }]}>
        <Text style={[s.planTitle, state === 'locked' && { color: colors.textSecondary }]}>{title}</Text>
        <Text style={s.rowMeta}>{meta}</Text>
      </View>
      {state === 'done' && (
        <View style={s.planDone}>
          <Icon name="check-small" size={14} color={colors.accent} />
        </View>
      )}
      {state === 'current' && <Icon name="chevron-down" size={20} color={colors.text} />}
      {state === 'available' && <Icon name="chevron-right" size={20} color={colors.textMuted} />}
      {state === 'locked' && <Icon name="lock-plan" size={18} color={colors.textMuted} />}
    </Pressable>
  );
}

// ---- Exercise row ------------------------------------------------------------------

export function ExerciseRow({ title, meta, onPress }: { title: string; meta: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={s.exerciseRow}>
      <View style={s.exerciseThumb}>
        <Icon name="play-18" size={18} color={colors.textSecondary} />
      </View>
      <View style={[s.rowText, { gap: 3 }]}>
        <Text style={s.dayTitle}>{title}</Text>
        <Text style={s.rowMeta}>{meta}</Text>
      </View>
      <Icon name="chevron-right" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

// ---- Program cards (Explore list + grid) --------------------------------------------

/**
 * How many summary lines fit in a square grid card: the card grows with the screen
 * (171 px in Figma, ~197 px on a Pro Max), so bigger phones get a third line.
 * Media 95 + borders 2 + top padding 10 + title 18 + gap 2; the bottom padding may
 * shrink to fit the last line. A launch hint takes one 16 px line.
 */
export function cardSummaryLines(width: number, withHint = false) {
  const free = width - 95 - 2 - 10 - 18 - 2 - (withHint ? 2 + 16 : 0);
  return Math.max(1, Math.floor(free / 18));
}

// Figma "Program card" (layout=grid). state=coming-soon: not tappable, scrim over the
// media, neutral "PRÓXIMAMENTE" tag with a clock, texts at 55 % and an optional launch hint.
export function ProgramGridCard({
  title,
  summary,
  summaryShort,
  width,
  onPress,
  badge,
  comingSoonLabel,
  launchHint,
  kindLabel,
  imageUrl,
}: {
  title: string;
  summary: string;
  /** Used when only two lines (or fewer) fit, i.e. on small phones. */
  summaryShort?: string;
  width: number;
  onPress?: () => void;
  /** Tag on the image of an available card, e.g. "HOME". */
  badge?: string;
  /** "PROGRAMA" or "CURSO", next to the badge on an available card. */
  kindLabel?: string;
  /** Set for a program that hasn't launched. */
  comingSoonLabel?: string;
  launchHint?: string;
  /** Card photo; the placeholder shows until a program has one. */
  imageUrl?: string;
}) {
  const soon = !!comingSoonLabel;
  // A coming-soon card only says so; HOME / GYM and PROGRAMA / CURSO show once it launches.
  const tags: { label: string; icon?: 'clock' }[] = soon
    ? [{ label: comingSoonLabel, icon: 'clock' }]
    : [badge, kindLabel].filter((l): l is string => !!l).map((label) => ({ label }));
  const hint = soon && !!launchHint;
  const summaryLines = cardSummaryLines(width, hint);
  const text = summaryLines < 3 && summaryShort ? summaryShort : summary;
  return (
    <Pressable
      onPress={soon ? undefined : onPress}
      disabled={soon}
      accessibilityRole={soon ? undefined : 'button'}
      accessibilityState={{ disabled: soon }}
      accessibilityLabel={[title, kindLabel, badge, comingSoonLabel, launchHint].filter(Boolean).join(', ')}
      style={({ pressed }) => [s.gridCard, { width, height: width }, pressed && !soon && s.pressed]}
    >
      <View style={s.gridCardMedia}>
        {imageUrl ? (
          <Image testID="program-card-image" source={{ uri: imageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
        ) : (
          <Icon name="image-placeholder" width={width} height={95} color={colors.borderStrong} color2={colors.surface2} />
        )}
        {soon && <View style={s.gridCardScrim} />}
        {tags.length > 0 && (
          <View style={s.gridCardTag}>
            {tags.map((x) => (
              <Tag key={x.label} tone="glass" label={x.label} icon={x.icon} />
            ))}
          </View>
        )}
      </View>
      <View style={s.gridCardBody}>
        <Text numberOfLines={1} style={[s.gridCardTitle, soon && s.gridCardFaded]}>
          {title}
        </Text>
        <Text numberOfLines={summaryLines} style={[s.gridCardText, soon && s.gridCardFaded]}>
          {text}
        </Text>
        {hint && (
          <Text numberOfLines={1} style={s.gridCardHint}>
            {launchHint}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

// ---- Styles --------------------------------------------------------------------------

const s = StyleSheet.create({
  pressed: { opacity: 0.8 },
  button: { height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  buttonSmall: { height: 46, borderRadius: 10, paddingHorizontal: 16 },
  buttonPrimary: { backgroundColor: colors.accent },
  buttonSecondary: { backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border },
  buttonLabel: { fontFamily: fonts.semibold, fontSize: 16 },

  tag: { borderWidth: 1, borderColor: colors.accent, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  tagLabel: { fontFamily: fonts.semibold, fontSize: 12, color: colors.accent },
  tagNeutral: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.bg, borderColor: colors.borderStrong },
  tagLabelNeutral: { color: colors.textSecondary, letterSpacing: 0.48, textTransform: 'uppercase' },
  tagGlass: { overflow: 'hidden', backgroundColor: 'rgba(14,14,15,0.32)', borderColor: 'rgba(255,255,255,0.22)' },

  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipSelected: { backgroundColor: colors.accentTint, borderColor: colors.accentTint, gap: 6, paddingRight: 10 },
  chipLabel: { fontFamily: fonts.medium, fontSize: 14, color: colors.text },

  filterChip: {
    height: 36,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface2,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipFilled: { backgroundColor: colors.accent, borderColor: colors.accent },
  filterChipOutlined: { borderWidth: 2, borderColor: colors.accent },
  filterChipLabel: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },

  back: {
    position: 'absolute',
    left: 15,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },

  hero: { height: 280, backgroundColor: colors.surface2, overflow: 'hidden' },

  ctaBar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 40, paddingHorizontal: 20 },

  rowText: { flex: 1, gap: 2 },
  rowMeta: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },

  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingLeft: 12,
    paddingRight: 14,
    paddingVertical: 12,
  },
  dayRowNext: { backgroundColor: colors.accentTint, borderWidth: 1, borderColor: colors.accent },
  dayStatus: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  dayStatusTodo: { borderWidth: 1.5, borderColor: colors.borderStrong },
  dayTitle: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  nextLabel: { fontFamily: fonts.semibold, fontSize: 12, color: colors.accent },

  planRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: 14, padding: 16 },
  planRowCurrent: { borderWidth: 1, borderColor: colors.borderStrong },
  planTitle: { fontFamily: fonts.semibold, fontSize: 17, color: colors.text },
  planDone: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.accentTint, alignItems: 'center', justifyContent: 'center' },

  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 14,
    paddingLeft: 10,
    paddingRight: 14,
    paddingVertical: 10,
  },
  exerciseThumb: { width: 72, height: 72, borderRadius: 10, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },


  gridCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, overflow: 'hidden' },
  gridCardMedia: { height: 95, backgroundColor: colors.surface2, overflow: 'hidden' },
  gridCardScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.scrim },
  gridCardTag: { position: 'absolute', top: 8, left: 8, right: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  gridCardBody: { flex: 1, paddingHorizontal: 12, paddingVertical: 10, gap: 2 },
  gridCardTitle: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 18, color: colors.text },
  gridCardText: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.textSecondary },
  gridCardFaded: { opacity: 0.55 },
  gridCardHint: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16, color: colors.textMuted },
});
