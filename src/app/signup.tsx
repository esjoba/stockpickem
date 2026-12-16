import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { Button, Card, Row, Screen, Stack, Text, TextField, colors, layout, radius, space } from '@/design';
import { auth, isEmail, passwordProblem, teamNameProblem, type Invite } from '@/auth';
import { actions } from '@/state/store';
import { TextLink } from '@/features/auth/TextLink';
import { SignupShowcase } from '@/features/auth/SignupShowcase';

/** Sign-up from an invite: team name and email on the left, the showcase on the right. */
export default function SignUpScreen() {
  const params = useLocalSearchParams<{ invite?: string }>();
  const { width } = useWindowDimensions();
  const wide = width >= layout.splitBreakpoint;
  const [teamName, setTeamName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState(params.invite ?? '');
  const [invite, setInvite] = useState<Invite | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Before anyone has an account, the first player signs up without an invite.
  const [ownerOpen, setOwnerOpen] = useState(false);
  const owner = ownerOpen && !code.trim();

  useEffect(() => {
    auth.ownerSignupOpen().then(setOwnerOpen);
  }, []);

  useEffect(() => {
    let live = true;
    const clean = code.trim();
    if (!clean) return setInvite(null);
    auth.lookupInvite(clean).then((i) => live && setInvite(i));
    return () => {
      live = false;
    };
  }, [code]);

  const submit = async () => {
    const problem =
      teamNameProblem(teamName) ??
      (!isEmail(email) ? 'Enter the email your invite went to.' : undefined) ??
      passwordProblem(password) ??
      (!invite && !owner ? "Stock Pick'em is invite only. Add the code from your invite." : undefined);
    if (problem) return setError(problem);
    setBusy(true);
    setError(null);
    const result = await auth.signUp({ email: email.trim(), password, teamName: teamName.trim(), invite: code.trim() });
    setBusy(false);
    if (!result.ok) return setError(result.error);
    if (result.value.profile) {
      // The backend skipped email confirmation: straight in, to make a team.
      actions.setOnboarded(false);
      if (invite?.leagueId) actions.joinLeague(invite.leagueId);
      return actions.signedIn(result.value.profile);
    }
    router.replace({ pathname: '/check-email', params: { email: email.trim(), dev: result.value.devLink ?? '', kind: 'signup' } });
  };

  const form = (
    <Stack gap="lg">
      <Stack gap="xs">
        <Text variant="hero">Stock Pick'em</Text>
        <Text color="textMuted">Fantasy stocks with your friends. Pick ten S&P 500 stocks a week, play them head to head, and find out who really reads the market best.</Text>
      </Stack>
      {owner ? (
        <Card tone="accent" padding="md" gap="xxs">
          <Text variant="label">You're the first player</Text>
          <Text variant="small" color="textMuted">
            No invite needed. Your account is the owner's, and you invite everyone else.
          </Text>
        </Card>
      ) : null}
      {invite ? (
        <Card tone="accent" padding="md" gap="xxs">
          <Text variant="label">{`${invite.from} invited you${invite.leagueName ? ` to ${invite.leagueName}` : ''}`}</Text>
          <Text variant="small" color="textMuted">
            {invite.leagueName ? 'Sign up and you join the league straight away.' : 'Sign up to make your team.'}
          </Text>
        </Card>
      ) : null}
      <Stack gap="md">
        <TextField kind="name" label="Team name" value={teamName} onChangeText={setTeamName} placeholder="Bull Run" returnKeyType="next" />
        <TextField kind="email" label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" hint="The one your invite went to." returnKeyType="next" />
        <TextField kind="newPassword" label="Password" value={password} onChangeText={setPassword} hint="At least 8 characters." onSubmit={params.invite || ownerOpen ? submit : undefined} />
        {!params.invite && !ownerOpen ? (
          <TextField kind="code" label="Invite code" value={code} onChangeText={setCode} placeholder="From your invite email" onSubmit={submit} />
        ) : null}
      </Stack>
      {error ? (
        <Text variant="small" color="loss" role="alert">
          {error}
        </Text>
      ) : null}
      <Button label="Create my account" onPress={submit} loading={busy} block />
      <TextLink label="Already playing? Sign in" align="center" onPress={() => router.replace('/signin')} />
    </Stack>
  );

  const showcase = (
    <View style={{ flex: 1, backgroundColor: colors.accentWash, borderRadius: radius.xl, padding: space.xl }}>
      <SignupShowcase teamName={teamName} />
    </View>
  );

  return (
    <Screen wide>
      {wide ? (
        <Row gap="xxl" align="start">
          <Stack width={layout.authFormWidth}>{form}</Stack>
          {showcase}
        </Row>
      ) : (
        <Stack gap="xl">
          {form}
          {showcase}
        </Stack>
      )}
    </Screen>
  );
}
