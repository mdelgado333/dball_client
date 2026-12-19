// Building blocks for Perfil, Suscripción and Ajustes (Figma "V1 · Perfil · Color").
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from './Icon';
import { colors, fonts } from '../constants/theme';

// ---- Header with back button (Suscripción, Ajustes) ---------------------------------

export function ScreenHeader({ title }: { title: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.header, { paddingTop: insets.top + 13 }]}>
      <Pressable onPress={() => router.back()} hitSlop={8} style={s.back}>
        <Icon name="chevron-left-22" size={22} color={colors.text} />
      </Pressable>
      <Text style={s.headerTitle}>{title}</Text>
    </View>
  );
}

export function SectionTitle({ title, eyebrow }: { title: string; eyebrow?: boolean }) {
  return <Text style={eyebrow ? s.eyebrow : s.sectionTitle}>{eyebrow ? title.toUpperCase() : title}</Text>;
}

// ---- Pills ---------------------------------------------------------------------------

export type PillTone = 'accent' | 'outline' | 'success' | 'tint';

export function Pill({ label, tone }: { label: string; tone: PillTone }) {
  const box = { accent: s.pillAccent, outline: s.pillOutline, success: s.pillSuccess, tint: s.pillTint }[tone];
  const color = { accent: colors.onAccent, outline: colors.text, success: colors.success, tint: colors.accent }[tone];
  return (
    <View style={[s.pill, box]}>
      <Text style={[s.pillText, { color }]}>{label}</Text>
    </View>
  );
}

// ---- Stat card (Tu progreso) ------------------------------------------------------------

export function StatCard({ value, label }: { value: string; label: string }) {
  return (
    <View style={s.stat}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

// ---- Toggle (Design System) --------------------------------------------------------------

export function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      style={[s.toggle, { backgroundColor: value ? colors.accent : colors.borderStrong }]}
    >
      <View style={[s.knob, value ? s.knobOn : s.knobOff]} />
    </Pressable>
  );
}

// ---- Segmented control (Figma "V2 · Spec selector de idioma") -------------------------------

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={s.segmented} accessibilityRole="radiogroup">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => !selected && onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={[s.segment, selected && s.segmentSelected]}
          >
            <Text style={[s.segmentLabel, selected && s.segmentLabelSelected]} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---- Grouped list --------------------------------------------------------------------------

export function ListGroup({ children }: { children: React.ReactNode }) {
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={s.group}>
      {rows.map((row, i) => (
        <React.Fragment key={i}>
          {i > 0 && <View style={s.divider} />}
          {row}
        </React.Fragment>
      ))}
    </View>
  );
}

export function ListRow({ icon, title, subtitle, value, right = 'chevron', onPress, dense }: {
  icon: IconName;
  title: string;
  subtitle?: string;
  value?: string;
  /** chevron (default), none, or a custom element such as a Toggle or Pill. */
  right?: 'chevron' | 'none' | React.ReactNode;
  onPress?: () => void;
  /** Vertical padding 8 instead of 14, for rows holding a 34 px control (50 px tall). */
  dense?: boolean;
}) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [s.row, dense && s.rowDense, pressed && { opacity: 0.7 }]}>
      <Icon name={icon} size={20} color={colors.textMuted} />
      <View style={s.rowText}>
        <Text style={s.rowTitle} numberOfLines={1}>{title}</Text>
        {subtitle && <Text style={s.rowSubtitle} numberOfLines={1}>{subtitle}</Text>}
      </View>
      {value && <Text style={s.rowValue} numberOfLines={1}>{value}</Text>}
      {right === 'chevron' ? <Icon name="chevron-right-20" size={20} color={colors.textMuted} /> : right === 'none' ? null : right}
    </Pressable>
  );
}

const s = StyleSheet.create({
  segmented: {
    flexDirection: 'row',
    gap: 2,
    padding: 2,
    width: 160,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface2,
  },
  segment: { flex: 1, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  segmentSelected: { backgroundColor: colors.accent },
  segmentLabel: { fontFamily: fonts.medium, fontSize: 13, color: colors.textSecondary },
  segmentLabelSelected: { fontFamily: fonts.semibold, color: colors.onAccent },

  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 20 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: fonts.semibold, fontSize: 18, color: colors.text },

  sectionTitle: { fontFamily: fonts.semibold, fontSize: 18, color: colors.text },
  eyebrow: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textMuted },

  pill: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  pillAccent: { backgroundColor: colors.accent },
  pillOutline: { borderWidth: 1, borderColor: colors.borderStrong, paddingVertical: 3, paddingHorizontal: 9 },
  pillSuccess: { backgroundColor: colors.successTint },
  pillTint: { backgroundColor: colors.accentTint },
  pillText: { fontFamily: fonts.semibold, fontSize: 12 },

  stat: { flex: 1, backgroundColor: colors.surface, borderRadius: 12, padding: 14, gap: 4 },
  statValue: { fontFamily: fonts.bold, fontSize: 22, color: colors.text },
  statLabel: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },

  toggle: { width: 44, height: 26, borderRadius: 13, justifyContent: 'center' },
  knob: { position: 'absolute', width: 20, height: 20, borderRadius: 10 },
  knobOn: { left: 21, backgroundColor: colors.onAccent },
  knobOff: { left: 3, backgroundColor: colors.textMuted },

  group: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, overflow: 'hidden' },
  divider: { height: 1, backgroundColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  rowDense: { paddingVertical: 8 },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: fonts.medium, fontSize: 15, color: colors.text },
  rowSubtitle: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },
  rowValue: { fontFamily: fonts.regular, fontSize: 14, color: colors.textMuted, marginRight: -8, maxWidth: 170 },
});
