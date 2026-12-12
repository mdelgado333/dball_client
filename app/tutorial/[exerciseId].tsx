// Tutorial — pantalla completa (Figma V1). Opened from "Ver tutorial" in the player;
// the workout stays where it was underneath. No real video yet: play/pause just
// runs a mock clock so the scrubber moves.
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Fade } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { CloseButton, formatClock, parseClock } from '../../components/workout';
import { useContent } from '../../context/Content';
import { colors, fonts } from '../../constants/theme';

export default function TutorialScreen() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { findExercise } = useContent();
  const exercise = findExercise(exerciseId);
  const length = exercise?.tutorialLength ? parseClock(exercise.tutorialLength) : 0;

  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [trackWidth, setTrackWidth] = useState(0);

  useEffect(() => {
    if (!playing) return;
    if (position >= length) {
      setPlaying(false);
      return;
    }
    const id = setTimeout(() => setPosition((p) => p + 1), 1000);
    return () => clearTimeout(id);
  }, [playing, position, length]);

  if (!exercise) {
    return (
      <View style={[styles.screen, { alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={styles.time}>{t('common.not-found')}</Text>
      </View>
    );
  }

  const fraction = length ? position / length : 0;
  const toggle = () => {
    if (!playing && position >= length) setPosition(0);
    setPlaying((p) => !p);
  };

  return (
    <Pressable style={styles.screen} onPress={toggle}>
      {!playing && (
        <View style={styles.play}>
          <Icon name="play-28" size={28} color={colors.onAccent} />
        </View>
      )}

      <View style={[styles.top, { top: insets.top + 6 }]}>
        <CloseButton onPress={() => router.back()} />
        <View style={styles.tag}>
          <Text style={styles.tagText}>{t('workout.tutorial-tag')}</Text>
        </View>
      </View>

      <View style={[styles.info, { paddingBottom: Math.max(insets.bottom, 16) + 4 }]}>
        <Fade from="rgba(14,14,15,0)" mid={[0.35, colors.bg]} to={colors.bg} />
        <Text style={styles.title}>{exercise.title}</Text>
        <Text style={styles.subtitle}>{exercise.tutorialSummary}</Text>
        <View style={styles.scrubber} onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}>
          <View style={styles.track}>
            <View style={[styles.fill, { width: trackWidth * fraction }]} />
          </View>
          <View style={[styles.knob, { left: trackWidth * fraction - 7 }]} />
        </View>
        <View style={styles.times}>
          <Text style={styles.time}>{formatClock(position)}</Text>
          <Text style={styles.time}>{exercise.tutorialLength ?? formatClock(0)}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  play: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  top: { position: 'absolute', left: 16, right: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tag: { height: 24, borderRadius: 12, paddingHorizontal: 10, backgroundColor: colors.surface2, justifyContent: 'center' },
  tagText: { fontFamily: fonts.medium, fontSize: 12, color: colors.text },
  info: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 64, paddingHorizontal: 20 },
  title: { fontFamily: fonts.bold, fontSize: 22, color: colors.text },
  subtitle: { fontFamily: fonts.regular, fontSize: 14, color: colors.textSecondary, marginTop: 5 },
  scrubber: { height: 14, justifyContent: 'center', marginTop: 20 },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.borderStrong, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: colors.accent },
  knob: { position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: colors.accent },
  times: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 3 },
  time: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
});
