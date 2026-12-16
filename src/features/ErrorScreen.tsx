import { router, type ErrorBoundaryProps } from 'expo-router';
import Head from 'expo-router/head';

import { Button, Icon, Screen, Stack, Text } from '@/design';

/**
 * Shown when a screen crashes, instead of a blank page. Expo Router uses it
 * for every route because the root layout exports it as ErrorBoundary.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <Screen>
      <Head>
        <title>Something went wrong | Stock Pick'em</title>
      </Head>
      <Stack gap="lg" align="center">
        <Icon name="alert" size="lg" color="loss" />
        <Text variant="title" align="center">
          Something went wrong
        </Text>
        <Text variant="body" color="textMuted" align="center">
          This screen hit an error. Your team and picks are safe. Try again, and if it keeps happening, let the league admin know.
        </Text>
        {/* Shown in every build, so a screenshot of this screen says what broke. */}
        <Text variant="caption" color="textFaint" align="center">
          {`Details: ${error.message}`}
        </Text>
        <Button label="Try again" onPress={retry} />
        <Button variant="quiet" label="Go to your team" onPress={() => router.replace('/')} />
      </Stack>
    </Screen>
  );
}
