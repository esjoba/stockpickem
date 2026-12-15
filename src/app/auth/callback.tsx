import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable } from 'react-native';

import { Screen, Stack, Text } from '@/design';
import { auth } from '@/auth';
import { actions, getState } from '@/state/store';

/** Where the email link lands: finish signing in, then go to the tour or the app. */
export default function AuthCallbackScreen() {
  const params = useLocalSearchParams<Record<string, string>>();
  const [error, setError] = useState<string | null>(null);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    auth.completeLink(params).then((result) => {
      if (!result.ok) return setError(result.error);
      const { profile, isNew, invite } = result.value;
      if (isNew) actions.setOnboarded(false);
      if (invite?.leagueId) actions.joinLeague(invite.leagueId);
      actions.signedIn(profile);
      router.replace(isNew || !getState().onboarded ? '/onboarding' : '/');
    });
  }, [params]);

  return (
    <Screen>
      <Stack gap="md">
        <Text variant="title">{error ? 'That link did not work' : 'Signing you in'}</Text>
        {error ? (
          <>
            <Text color="textMuted">{error}</Text>
            <Pressable onPress={() => router.replace('/signin')} accessibilityRole="link">
              <Text variant="label" color="accentText">
                Send a new link
              </Text>
            </Pressable>
          </>
        ) : null}
      </Stack>
    </Screen>
  );
}
