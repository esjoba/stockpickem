import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors } from '@/design';
import { loadPrices } from '@/data/market/source';
import { hydrate, useAppState } from '@/state/store';

export default function RootLayout() {
  const { hydrated } = useAppState();
  useEffect(() => {
    hydrate();
    loadPrices();
  }, []);
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {hydrated ? (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
      ) : (
        <View style={{ flex: 1, backgroundColor: colors.background }} />
      )}
    </SafeAreaProvider>
  );
}
