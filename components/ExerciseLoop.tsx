// Silent demo clip that loops at the top of the workout player. Mixes with the
// user's music instead of pausing it, and shows no controls.
import React from 'react';
import { StyleSheet } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCachedVideo } from '../lib/videoCache';

export function ExerciseLoop({ url }: { url: string }) {
  const source = useCachedVideo(url);
  return source ? <LoopPlayer key={source} source={source} /> : null;
}

function LoopPlayer({ source }: { source: string }) {
  const player = useVideoPlayer(source, (p) => {
    p.loop = true;
    p.muted = true;
    p.audioMixingMode = 'mixWithOthers';
    p.play();
  });
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />;
}
