// Cold-start intro (Figma "DBALL ALL FLOWS" 120-2, docs: DBALL_splash_instrucciones.pdf).
// The native launch screen is plain orange; this overlay takes over and plays:
//   1. logo fades in (0.96 → 1)            0–300 ms, ease-out
//   2. OFF at rest                         300–700
//   3. switch to ON: ball +48 pt (spring), background to white, inside to orange,
//      light haptic                        700–1000
//   4. ON at rest                          1000–1600
//   5. zoom into the biggest black panel of the ball until it fills the screen
//                                          1600–2500, bezier(0.7, 0, 0.84, 0)
//   6. the black fades away and the first screen appears  2500–2900, ease-out
// Decided 22/12/2026: no cut to a separate black-and-seams frame (Figma S4); the zoom
// itself goes to black. A tap skips to step 6. With Reduce Motion: no switch or
// zoom, the logo for 600 ms and the fade. Sizes come from the 375-wide Figma frames.
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import * as SplashScreen from 'expo-splash-screen';
import * as Haptics from 'expo-haptics';
import { LOGO_BALL, LOGO_BODY, LOGO_HEIGHT, LOGO_TRANSFORM, LOGO_WIDTH } from './logoPaths';

export const SPLASH_ORANGE = '#FF8200';
const WHITE = '#FFFFFF';
const FRAME = 375;
const LOGO = { w: 120.5, h: 100 };
const INSIDE = { x: 8, y: 6, w: 104, h: 64, r: 13 };
const BALL_SHIFT = 48;
// Target: centre of the largest solid black panel of the ball (lower left), in the
// logo's source pixels with the ball ON, and that panel's radius.
const PX = LOGO.w / 2304;
const TARGET = { x: (580 + (BALL_SHIFT / PX) - 1152) * PX, y: (972 - 956) * PX, radius: 164 * PX };

export function SplashIntro() {
  const { width, height } = useWindowDimensions();
  const k = width / FRAME;
  const [done, setDone] = useState(false);

  const appear = useRef(new Animated.Value(0)).current; // native
  const ball = useRef(new Animated.Value(0)).current; // native (spring)
  const on = useRef(new Animated.Value(0)).current; // JS: colours
  const zoom = useRef(new Animated.Value(0)).current; // native
  const fade = useRef(new Animated.Value(1)).current; // native
  const running = useRef<Animated.CompositeAnimation | null>(null);
  const finishing = useRef(false);
  const started = useRef(false);

  const finish = () => {
    if (finishing.current) return;
    finishing.current = true;
    running.current?.stop();
    Animated.timing(fade, { toValue: 0, duration: 400, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => setDone(true));
  };

  const start = async () => {
    if (started.current) return;
    started.current = true;
    SplashScreen.hideAsync();
    const reduceMotion = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false);
    const fadeIn = Animated.timing(appear, { toValue: 1, duration: 300, easing: Easing.out(Easing.quad), useNativeDriver: true });
    if (reduceMotion) {
      running.current = Animated.sequence([fadeIn, Animated.delay(600)]);
      running.current.start(({ finished }) => finished && finish());
      return;
    }
    running.current = Animated.sequence([
      fadeIn,
      Animated.delay(400),
      Animated.parallel([
        Animated.spring(ball, { toValue: 1, stiffness: 300, damping: 22, useNativeDriver: true }),
        Animated.timing(on, { toValue: 1, duration: 300, easing: Easing.out(Easing.quad), useNativeDriver: false }),
      ]),
      Animated.delay(600),
      Animated.timing(zoom, { toValue: 1, duration: 900, easing: Easing.bezier(0.7, 0, 0.84, 0), useNativeDriver: true }),
    ]);
    running.current.start(({ finished }) => finished && finish());
  };

  // Light haptic when the switch lands (step 3 ends at 1000 ms).
  useEffect(() => {
    const id = setTimeout(() => {
      if (!finishing.current) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }, 1000);
    // Never leave the native splash up if layout somehow doesn't fire.
    const safety = setTimeout(() => SplashScreen.hideAsync(), 1500);
    return () => {
      clearTimeout(id);
      clearTimeout(safety);
    };
  }, []);

  if (done) return null;

  const logoW = LOGO.w * k;
  const logoH = LOGO.h * k;
  // Enough to cover the screen's half-diagonal with the black panel, plus margin.
  const scale = Math.ceil((Math.hypot(width, height) / 2 / (TARGET.radius * k)) * 1.15);
  const lerp = (to: number) => zoom.interpolate({ inputRange: [0, 1], outputRange: [0, to] });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity: fade }]} onLayout={start}>
      <Pressable style={StyleSheet.absoluteFill} onPress={finish}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: on.interpolate({ inputRange: [0, 1], outputRange: [SPLASH_ORANGE, WHITE] }) },
          ]}
        />
        {/* Full-screen container, scaled from the centre (translate before scale). */}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            styles.center,
            {
              // The target point slides to the centre while the scale grows, so it
              // stays under the zoom: screen = d·(1 + (S−1)e) − d·S·e = d·(1 − e).
              transform: [
                { translateX: lerp(-TARGET.x * k * scale) },
                { translateY: lerp(-TARGET.y * k * scale) },
                { scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1, scale] }) },
              ],
            },
          ]}
        >
          <Animated.View
            style={{
              width: logoW,
              height: logoH,
              opacity: appear,
              transform: [{ scale: appear.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
            }}
          >
            <Animated.View
              style={{
                position: 'absolute',
                left: INSIDE.x * k,
                top: INSIDE.y * k,
                width: INSIDE.w * k,
                height: INSIDE.h * k,
                borderRadius: INSIDE.r * k,
                backgroundColor: on.interpolate({ inputRange: [0, 1], outputRange: [WHITE, SPLASH_ORANGE] }),
              }}
            />
            <Svg width={logoW} height={logoH} viewBox={`0 0 ${LOGO_WIDTH} ${LOGO_HEIGHT}`} style={StyleSheet.absoluteFill}>
              <G transform={LOGO_TRANSFORM}>
                <Path d={LOGO_BODY} fill="#000" />
              </G>
            </Svg>
            <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: ball.interpolate({ inputRange: [0, 1], outputRange: [0, BALL_SHIFT * k] }) }] }]}>
              <Svg width={logoW} height={logoH} viewBox={`0 0 ${LOGO_WIDTH} ${LOGO_HEIGHT}`}>
                <G transform={LOGO_TRANSFORM}>
                  <Path d={LOGO_BALL} fill="#000" />
                </G>
              </Svg>
            </Animated.View>
          </Animated.View>
        </Animated.View>

      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 10, backgroundColor: SPLASH_ORANGE },
  center: { alignItems: 'center', justifyContent: 'center' },
});
