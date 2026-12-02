// Building blocks for the workout player (Figma "V1 · Reproductor de ejercicio · Color").
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '../constants/theme';

// ---- Header: close button + one segment per exercise --------------------------------

export type SegmentState = 'done' | 'current' | 'todo';

export function PlayerHeader({ segments, label, onClose }: { segments?: SegmentState[]; label?: string; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.header, { top: insets.top + 6 }]} pointerEvents="box-none">
      <CloseButton onPress={onClose} />
      {segments && (
        <View style={s.headerProgress}>
          <View style={s.segments}>
            {segments.map((state, i) => (
              <View
                key={i}
                style={[s.segment, { backgroundColor: state === 'done' ? colors.accent : state === 'current' ? colors.text : colors.borderStrong }]}
              />
            ))}
          </View>
          {label && <Text style={s.headerLabel}>{label}</Text>}
        </View>
      )}
    </View>
  );
}

export function CloseButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} style={s.close}>
      <Text style={s.closeText}>×</Text>
    </Pressable>
  );
}

// ---- Set row (done | now | todo) ------------------------------------------------------

export type SetState = 'done' | 'now' | 'todo';

export function SetRow({ state, title, meta, rightLabel }: { state: SetState; title: string; meta: string; rightLabel?: string }) {
  const now = state === 'now';
  const done = state === 'done';
  return (
    <View style={[s.setRow, now && s.setRowNow]}>
      <View style={[s.setStatus, done ? s.setStatusDone : s.setStatusOpen]}>
        {done && <Text style={s.setCheck}>✓</Text>}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[s.setTitle, done && { color: colors.textMuted }]}>{title}</Text>
        <Text style={s.setMeta}>{meta}</Text>
      </View>
      {rightLabel && <Text style={[s.setRight, now && s.setRightNow]}>{rightLabel}</Text>}
    </View>
  );
}

// ---- Rest ring ---------------------------------------------------------------------------

const RING = 240;
const STROKE = 10;
const RADIUS = 115;
const CIRC = 2 * Math.PI * RADIUS;

/** Remaining rest as an arc that starts at 12 o'clock and runs clockwise. */
export function RestRing({ fraction, children }: { fraction: number; children?: React.ReactNode }) {
  const f = Math.max(0, Math.min(1, fraction));
  return (
    <View style={s.ring}>
      <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
        <Circle cx={RING / 2} cy={RING / 2} r={RADIUS} stroke={colors.surface2} strokeWidth={STROKE} fill="none" />
        {f > 0 && (
          <Circle
            cx={RING / 2}
            cy={RING / 2}
            r={RADIUS}
            stroke={colors.accent}
            strokeWidth={STROKE}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${CIRC} ${CIRC}`}
            strokeDashoffset={CIRC * (1 - f)}
            transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
          />
        )}
      </Svg>
      {children}
    </View>
  );
}

// ---- Stat tile (Día completado) -------------------------------------------------------------

export function StatTile({ value, label }: { value: string; label: string }) {
  return (
    <View style={s.stat}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

// ---- Progress bar ----------------------------------------------------------------------------

export function ProgressBar({ fraction, height = 8 }: { fraction: number; height?: number }) {
  return (
    <View style={[s.bar, { height, borderRadius: height / 2 }]}>
      <View style={[s.barFill, { width: `${Math.round(Math.max(0, Math.min(1, fraction)) * 100)}%`, borderRadius: height / 2 }]} />
    </View>
  );
}

// ---- Helpers ---------------------------------------------------------------------------------

export const formatClock = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const parseClock = (clock: string) => {
  const [m, sec] = clock.split(':').map(Number);
  return m * 60 + (sec || 0);
};

const s = StyleSheet.create({
  header: { position: 'absolute', left: 16, right: 20, flexDirection: 'row', alignItems: 'flex-start', gap: 16, zIndex: 10 },
  headerProgress: { flex: 1, paddingTop: 18, gap: 6 },
  segments: { flexDirection: 'row', gap: 6 },
  segment: { flex: 1, height: 4, borderRadius: 2 },
  headerLabel: { fontFamily: fonts.medium, fontSize: 12, color: colors.textSecondary },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(14,14,15,0.6)', alignItems: 'center', justifyContent: 'center' },
  closeText: { fontFamily: fonts.medium, fontSize: 22, color: colors.text, marginTop: -2 },

  setRow: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 11,
    paddingRight: 15,
    gap: 12,
  },
  setRowNow: { borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.accentTint, paddingLeft: 10, paddingRight: 14 },
  setStatus: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  setStatusDone: { backgroundColor: colors.accent },
  setStatusOpen: { borderWidth: 1.5, borderColor: colors.borderStrong },
  setCheck: { fontFamily: fonts.bold, fontSize: 14, color: colors.onAccent },
  setTitle: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  setMeta: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },
  setRight: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },
  setRightNow: { fontFamily: fonts.semibold, color: colors.text },

  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },

  stat: {
    flex: 1,
    height: 76,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    paddingTop: 15,
    gap: 4,
  },
  statValue: { fontFamily: fonts.bold, fontSize: 20, color: colors.text },
  statLabel: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },

  bar: { backgroundColor: colors.surface2, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: colors.accent },
});
