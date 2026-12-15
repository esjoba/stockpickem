import { router, useLocalSearchParams } from 'expo-router';
import { Pressable } from 'react-native';

import { Badge, Button, Card, Quote, Screen, Stack, Text } from '@/design';

/** After sign-up or sign-in: the link is on its way. */
export default function CheckEmailScreen() {
  const { email, dev, kind } = useLocalSearchParams<{ email?: string; dev?: string; kind?: string }>();
  const signup = kind === 'signup';

  return (
    <Screen>
      <Stack gap="xl">
        <Stack gap="sm">
          <Text variant="hero">{signup ? 'Welcome aboard!' : 'Check your email'}</Text>
          <Text variant="title" weight="medium">
            {signup
              ? 'Just confirm your email & you can start showing the world that you are the worlds best stock picker'
              : 'Open the link we sent and you are back in.'}
          </Text>
          {email ? <Text color="textMuted">{`The link went to ${email}. It works once.`}</Text> : null}
        </Stack>

        {signup ? (
          <Stack gap="xl">
            <Text>
              Investing with your own or others money is not a game, and the excitement to win & compete cannot supercede respect for the risk that comes with it. Stock Pick'Em was built to focus solely on the excitement to win & compete without any of the risk. So you can finally own a stock for just one week to see if your intuition & analysis was better than your friends.
            </Text>
            <Quote text="If you aren't willing to own a stock for 10 years, don't even think about owning it for 10 minutes." by="Warren Buffett" />
          </Stack>
        ) : null}

        {dev ? (
          <Card tone="sunken" gap="sm">
            <Badge label="DEV" tone="highlight" />
            <Text variant="small" color="textMuted">
              Accounts are on this device until Supabase is connected, so no email goes out. Open the link here instead.
            </Text>
            <Button variant="secondary" label="Open the email link" onPress={() => router.replace(dev as never)} />
          </Card>
        ) : null}

        <Pressable onPress={() => router.replace(signup ? '/signup' : '/signin')} accessibilityRole="link">
          <Text variant="label" color="accentText">
            Wrong email? Start again
          </Text>
        </Pressable>
      </Stack>
    </Screen>
  );
}
