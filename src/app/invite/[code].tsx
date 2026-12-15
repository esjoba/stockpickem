import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button, Card, Screen, Stack, Text, TopBar } from '@/design';
import { auth, type Invite } from '@/auth';
import { actions, useAppState } from '@/state/store';

/** An invite link: sign up from it, or join its league when already signed in. */
export default function InviteScreen() {
  const { code = '' } = useLocalSearchParams<{ code: string }>();
  const { profile, leagues } = useAppState();
  const [invite, setInvite] = useState<Invite | null | undefined>(undefined);

  useEffect(() => {
    auth.lookupInvite(code).then(setInvite);
  }, [code]);

  const header = <TopBar title="Invite" onBack={() => router.replace(profile ? '/leagues' : '/signup')} />;
  if (invite === undefined) return <Screen header={header}>{null}</Screen>;
  if (invite === null) {
    return (
      <Screen header={header}>
        <Card gap="sm">
          <Text variant="heading">This invite doesn't work</Text>
          <Text color="textMuted">Check the link in your email, or ask your friend to send a new one.</Text>
        </Card>
      </Screen>
    );
  }

  const inLeague = !!invite.leagueId && leagues.includes(invite.leagueId);
  const join = () => {
    if (invite.leagueId) actions.joinLeague(invite.leagueId);
    router.replace('/leagues');
  };

  return (
    <Screen header={header}>
      <Card gap="md">
        <Text variant="title">{`${invite.from} invited you${invite.leagueName ? ` to ${invite.leagueName}` : " to Stock Pick'em"}`}</Text>
        <Text color="textMuted">
          {invite.leagueName
            ? 'Draft S&P 500 stocks in December, then play the league head to head every week of the season.'
            : 'Pick ten S&P 500 stocks a week and see whose picks come out on top.'}
        </Text>
        {!profile ? (
          <Button label="Sign up" onPress={() => router.replace({ pathname: '/signup', params: { invite: invite.code } })} />
        ) : invite.leagueId ? (
          inLeague ? (
            <Text variant="label">{`You're already in ${invite.leagueName}.`}</Text>
          ) : (
            <Button label={`Join ${invite.leagueName}`} onPress={join} />
          )
        ) : (
          <Text variant="label">You're already playing.</Text>
        )}
      </Card>
    </Screen>
  );
}
