// Hands over from the native splash: the same logo, in the same place, zooms in and
// fades out to reveal the first screen. The native splash is hidden only once this
// overlay has drawn, so there is no flash in between.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { colors } from '../constants/theme';

// Must match the expo-splash-screen plugin in app.json (image and imageWidth).
const LOGO = require('../assets/images/splash-icon.png');
const LOGO_SIZE = 220;

export function SplashZoom() {
  const [done, setDone] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;

  const start = () => {
    SplashScreen.hideAsync();
    Animated.timing(progress, {
      toValue: 1,
      duration: 650,
      delay: 150,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => setDone(true));
  };

  // If the image never reports drawing, don't keep the native splash up forever.
  useEffect(() => {
    const id = setTimeout(() => SplashScreen.hideAsync(), 1500);
    return () => clearTimeout(id);
  }, []);

  if (done) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.overlay, { opacity: progress.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }) }]}
    >
      <Animated.Image
        source={LOGO}
        onLoadEnd={start}
        style={{ width: LOGO_SIZE, height: LOGO_SIZE, transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 8] }) }] }}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', zIndex: 10 },
});
