import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { Button, Card, Row, Screen, Stack, Text, TextField, colors, layout, radius, space } from '@/design';
import { auth, isEmail, teamNameProblem, type Invite } from '@/auth';
import { SignupShowcase } from '@/features/auth/SignupShowcase';

/** Sign-up from an invite: team name and email on the left, the showcase on the right. */
export default function SignUpScreen() {
  const params = useLocalSearchParams<{ invite?: string }>();
  const { width } = useWindowDimensions();
  const wide = width >= layout.splitBreakpoint;
  const [teamName, setTeamName] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState(params.invite ?? '');
  const [invite, setInvite] = useState<Invite | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
    const problem = teamNameProblem(teamName) ?? (!isEmail(email) ? 'Enter the email your invite went to.' : undefined) ?? (!invite ? 'Stock Pick\'em is invite only. Add the code from your invite.' : undefined);
    if (problem) return setError(problem);
    setBusy(true);
    setError(null);
    const result = await auth.signUp({ email: email.trim(), teamName: teamName.trim(), invite: code.trim() });
    setBusy(false);
    if (!result.ok) return setError(result.error);
    router.replace({ pathname: '/check-email', params: { email: email.trim(), dev: result.value.devLink ?? '', kind: 'signup' } });
  };

  const form = (
    <Stack gap="lg">
      <Stack gap="xs">
        <Text variant="hero">Stock Pick'em</Text>
        <Text color="textMuted">Fantasy stocks with your friends. Pick ten S&P 500 stocks a week, play them head to head, and find out who really reads the market best.</Text>
      </Stack>
      {invite ? (
        <Card tone="accent" padding="md" gap="xxs">
          <Text variant="label">{`${invite.from} invited you${invite.leagueName ? ` to ${invite.leagueName}` : ''}`}</Text>
          <Text variant="small" color="textMuted">
            {invite.leagueName ? 'Sign up and you join the league straight away.' : 'Sign up to make your team.'}
          </Text>
        </Card>
      ) : null}
      <Stack gap="sm">
        <Text variant="label">Team name</Text>
        <TextField value={teamName} onChangeText={setTeamName} placeholder="Bull Run" accessibilityLabel="Team name" />
        <Text variant="label">Email</Text>
        <TextField value={email} onChangeText={setEmail} placeholder="you@example.com" accessibilityLabel="Email" />
        {!params.invite ? (
          <>
            <Text variant="label">Invite code</Text>
            <TextField value={code} onChangeText={setCode} placeholder="From your invite email" accessibilityLabel="Invite code" />
          </>
        ) : null}
      </Stack>
      {error ? (
        <Text variant="small" color="loss">
          {error}
        </Text>
      ) : null}
      <Button label={busy ? 'Sending' : 'Submit'} onPress={submit} disabled={busy} block />
      <Pressable onPress={() => router.replace('/signin')} accessibilityRole="link">
        <Text variant="label" color="accentText" align="center">
          Already playing? Sign in
        </Text>
      </Pressable>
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
