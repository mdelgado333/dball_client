import 'react-native-gesture-handler'; // This needs to be the first import!
import '../i18n';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import { ContentProvider } from '../context/Content';
import { SessionProvider } from '../context/Session';
import { PurchasesProvider } from '../context/Purchases';
import { colors } from '../constants/theme';
import { useAnalyticsIdentity } from '../lib/useAnalyticsIdentity';
import { useAnalyticsLanguage } from '../lib/useAnalyticsLanguage';
import { useAnalyticsUnits } from '../lib/useAnalyticsUnits';
import { Sentry, initSentry } from '../lib/sentry';
import { listenForAuthLinks } from '../lib/authLinks';
import { SplashZoom } from '../components/SplashZoom';

initSentry();

export { ErrorBoundary } from '../components/ErrorFallback';

SplashScreen.preventAutoHideAsync();
// Before any screen mounts, so links from auth emails are never missed.
listenForAuthLinks();

function Layout() {
  useAnalyticsIdentity();
  useAnalyticsLanguage();
  useAnalyticsUnits();
  const [fontsLoaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });

  // The native splash stays up until the fonts load; SplashZoom then takes over and
  // hides it once its own copy of the logo is on screen.
  if (!fontsLoaded) return null;

  return (
    <PurchasesProvider>
      <ContentProvider>
        <SessionProvider>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="program/[id]" />
            <Stack.Screen name="day/[id]" />
            <Stack.Screen name="workout/[dayId]" options={{ gestureEnabled: false }} />
            <Stack.Screen name="tutorial/[exerciseId]" options={{ presentation: 'fullScreenModal' }} />
            <Stack.Screen name="subscription" />
            <Stack.Screen name="settings" />
            <Stack.Screen name="forgot-password" />
            <Stack.Screen name="reset-password" options={{ gestureEnabled: false }} />
            <Stack.Screen name="auth/callback" options={{ gestureEnabled: false }} />
            <Stack.Screen name="modal" options={{ presentation: 'transparentModal', animation: 'fade' }} />
            <Stack.Screen name="+not-found" options={{ headerShown: true }} />
          </Stack>
          <SplashZoom />
        </SessionProvider>
      </ContentProvider>
    </PurchasesProvider>
  );
}

export default Sentry.wrap(Layout);
