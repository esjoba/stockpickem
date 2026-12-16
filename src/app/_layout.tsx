import { BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold } from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors, Toaster } from '@/design';
import { loadPrices } from '@/data/market/source';
import { hydrate, useAppState } from '@/state/store';
import { documentTitle } from '@/features/pageTitles';

export { ErrorBoundary } from '@/features/ErrorScreen';

// Keep the splash up until fonts and saved data are ready, so nothing flashes.
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const { hydrated, profile } = useAppState();
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });
  // A font that fails to load falls back to the system font rather than blocking the app.
  const ready = hydrated && (fontsLoaded || !!fontError);
  const signedIn = !!profile;

  useEffect(() => {
    hydrate();
    loadPrices();
  }, []);
  const pathname = usePathname();
  useEffect(() => {
    if (typeof document !== 'undefined') document.title = documentTitle(pathname);
  }, [pathname]);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {ready ? (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="replay" />
            <Stack.Screen name="swap" />
            <Stack.Screen name="leaderboard" />
            <Stack.Screen name="send-invite" />
            <Stack.Screen name="create-league" />
            <Stack.Screen name="join-league" />
            <Stack.Screen name="league/[id]/index" />
            <Stack.Screen name="league/[id]/draft" />
            <Stack.Screen name="league/[id]/scoring" />
            {/* Transparent, so a wide window keeps the page it came from beside the panel. */}
            <Stack.Screen name="stock/[symbol]" options={{ presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: colors.clear } }} />
            <Stack.Screen name="team/[id]" />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="signin" />
            <Stack.Screen name="signup" />
            <Stack.Screen name="check-email" />
            <Stack.Screen name="forgot-password" />
          </Stack.Protected>
          {/* Open either way: email links and invites. */}
          <Stack.Screen name="auth/callback" />
          <Stack.Screen name="reset-password" />
          <Stack.Screen name="invite/[code]" />
        </Stack>
      ) : (
        <View style={{ flex: 1, backgroundColor: colors.background }} />
      )}
      <Toaster />
    </SafeAreaProvider>
  );
}
