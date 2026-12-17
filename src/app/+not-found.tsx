import { router } from 'expo-router';
import Head from 'expo-router/head';

import { Button, Icon, Screen, Stack, Text } from '@/design';

export default function NotFound() {
  return (
    <Screen>
      <Head>
        <title>Page not found | Ticker League</title>
      </Head>
      <Stack gap="lg" align="center">
        <Icon name="search" size="lg" color="textFaint" />
        <Text variant="title" align="center">
          This page is off the board
        </Text>
        <Text variant="body" color="textMuted" align="center">
          The link may be old or mistyped.
        </Text>
        <Button label="Go to my team" onPress={() => router.replace('/')} />
      </Stack>
    </Screen>
  );
}
