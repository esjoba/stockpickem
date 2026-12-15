import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors } from '@/design';
import { loadPrices } from '@/data/market/source';
import { hydrate, useAppState } from '@/state/store';

export default function RootLayout() {
  const { hydrated, profile } = useAppState();
  const signedIn = !!profile;
  useEffect(() => {
    hydrate();
    loadPrices();
  }, []);
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {hydrated ? (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="replay" />
            <Stack.Screen name="swap" />
            <Stack.Screen name="leaderboard" />
            <Stack.Screen name="send-invite" />
            <Stack.Screen name="league/[id]/index" />
            <Stack.Screen name="league/[id]/draft" />
            <Stack.Screen name="league/[id]/scoring" />
            <Stack.Screen name="stock/[symbol]" />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="signup" />
            <Stack.Screen name="signin" />
            <Stack.Screen name="check-email" />
          </Stack.Protected>
          {/* Open either way: the email link and invites. */}
          <Stack.Screen name="auth/callback" />
          <Stack.Screen name="invite/[code]" />
        </Stack>
      ) : (
        <View style={{ flex: 1, backgroundColor: colors.background }} />
      )}
    </SafeAreaProvider>
  );
}
