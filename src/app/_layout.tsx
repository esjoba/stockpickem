import { BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold } from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Fragment, useEffect } from 'react';
import { Platform, View, useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { applyScheme, colors, currentScheme, DataLoading, Toaster } from '@/design';
import { usePriceStatus } from '@/data/market/source';
import { loadPrices } from '@/data/market/source';
import { actions, hydrate, useAppState } from '@/state/store';
import { documentTitle } from '@/features/pageTitles';
import { startOnlineSync } from '@/online/sync';
import { auth } from '@/auth';

export { ErrorBoundary } from '@/features/ErrorScreen';

// Keep the splash up until fonts and saved data are ready, so nothing flashes.
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const { hydrated, profile, appearance } = useAppState();
  const device = useColorScheme();
  const scheme = appearance === 'system' ? (device === 'dark' ? 'dark' : 'light') : appearance;
  // Swap the colour roles before anything draws with them.
  if (currentScheme() !== scheme) applyScheme(scheme);
  const prices = usePriceStatus();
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
    // Builders turn the demo clock on and off with ?clock=demo or ?clock=live on the web. It is saved, like any setting.
    hydrate().then(() => {
      const asked = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('clock') : null;
      if (asked === 'demo' || asked === 'live') actions.setClock(asked);
    });
    loadPrices();
  }, []);
  // Leagues played online load once a player is signed in, and stay fresh while the app is open.
  useEffect(() => (hydrated && profile ? startOnlineSync() : undefined), [hydrated, profile?.id]);
  // Whether this account may have the demo team is asked of the server, never decided in the app.
  useEffect(() => {
    if (!hydrated || !profile) return;
    let live = true;
    auth.demoTeamAccess().then((ok) => live && actions.setDemoAccess(ok)).catch(() => {});
    return () => {
      live = false;
    };
  }, [hydrated, profile?.id]);
  const pathname = usePathname();
  useEffect(() => {
    if (typeof document !== 'undefined') document.title = documentTitle(pathname);
  }, [pathname]);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.documentElement.style.colorScheme = scheme;
    document.body.style.backgroundColor = colors.background;
  }, [scheme]);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  return (
    <SafeAreaProvider>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {/* A new scheme redraws everything, so every colour is read again. */}
      <Fragment key={scheme}>
      <DataLoading loading={prices.kind === 'loading' && signedIn}>
      {ready ? (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="replay" />
            {/* A stock opened on a wide window: transparent, so the page it came from stays beside the panel. */}
            <Stack.Screen name="stock-panel/[symbol]" options={{ presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: colors.clear } }} />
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
      </DataLoading>
      <Toaster />
      </Fragment>
    </SafeAreaProvider>
  );
}
