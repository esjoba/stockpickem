import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useWindowDimensions } from 'react-native';

import { Button, Card, Divider, Logo, Row, Screen, Stack, Text, TextField, layout } from '@/design';
import { auth, isEmail } from '@/auth';
import { actions } from '@/state/store';
import { AppShowcase } from '@/features/auth/AppShowcase';
import { TextLink } from '@/features/auth/TextLink';

/** Sign in with email and password, beside a showcase of the game for anyone new. */
export default function SignInScreen() {
  const { width } = useWindowDimensions();
  const wide = width >= layout.splitBreakpoint;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState<'password' | 'link' | null>(null);
  const [newHere, setNewHere] = useState(false);
  // Before anyone has an account, Sign up goes straight to the form: the first player needs no invite.
  const [ownerOpen, setOwnerOpen] = useState(false);
  useEffect(() => {
    auth.ownerSignupOpen().then(setOwnerOpen);
  }, []);

  const submit = async () => {
    const next = {
      email: isEmail(email) ? undefined : 'Enter the email you signed up with.',
      password: password ? undefined : 'Enter your password.',
    };
    setErrors(next);
    if (next.email || next.password) return;
    setBusy('password');
    const result = await auth.signIn(email.trim(), password);
    setBusy(null);
    if (!result.ok) return setErrors({ form: result.error });
    actions.signedIn(result.value.profile);
  };

  const sendLink = async () => {
    if (!isEmail(email)) return setErrors({ email: 'Enter your email and we will send a one-time link.' });
    setBusy('link');
    setErrors({});
    const result = await auth.sendSignInLink(email.trim());
    setBusy(null);
    if (!result.ok) return setErrors({ form: result.error });
    router.replace({ pathname: '/check-email', params: { email: email.trim(), dev: result.value.devLink ?? '', kind: 'signin' } });
  };

  const form = (
    <Stack gap="xl" width={layout.authFormWidth}>
      <Stack gap="lg">
        <Logo wordmark />
        <Stack gap="xs">
          <Text variant="display">Sign in</Text>
          <Text color="textMuted">Your team is waiting. Lineups lock Sunday at 23:59 CET.</Text>
        </Stack>
      </Stack>

      <Stack gap="md">
        <TextField kind="email" label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" error={errors.email} returnKeyType="next" />
        <Stack gap="sm">
          <TextField kind="password" label="Password" value={password} onChangeText={setPassword} error={errors.password} onSubmit={submit} />
          <Row justify="end">
            <TextLink
              label="Forgot password?"
              onPress={() => router.push({ pathname: '/forgot-password', params: isEmail(email) ? { email: email.trim() } : {} })}
            />
          </Row>
        </Stack>
      </Stack>

      {errors.form ? (
        <Card tone="sunken" padding="md">
          <Text variant="small" color="loss" role="alert">
            {errors.form}
          </Text>
        </Card>
      ) : null}

      <Stack gap="sm">
        <Button label="Sign in" onPress={submit} loading={busy === 'password'} disabled={busy === 'link'} block />
        <Button variant="quiet" label="Email me a sign-in link instead" onPress={sendLink} loading={busy === 'link'} block />
      </Stack>

      <Divider />

      <Stack gap="md">
        <Row gap="xs" justify="center">
          <Text variant="label" color="textMuted">
            New to Ticker League?
          </Text>
          <TextLink label="Sign up" onPress={() => (ownerOpen ? router.push('/signup') : setNewHere(true))} />
        </Row>
        {newHere ? (
          <Card tone="accent" padding="md" gap="sm">
            <Text variant="heading">Ticker League is invite only</Text>
            <Text variant="small" color="textMuted">
              Ask a friend who already plays to invite you. They open Settings and choose Invite a friend, and your sign-up link arrives by email.
            </Text>
            <TextLink label="I have an invite code" onPress={() => router.push('/signup')} />
          </Card>
        ) : null}
      </Stack>
    </Stack>
  );

  return (
    <Screen wide>
      {wide ? (
        <Row gap="xxxl" align="center">
          {form}
          <AppShowcase />
        </Row>
      ) : (
        <Stack gap="xl" align="center">
          <AppShowcase compact />
          {form}
        </Stack>
      )}
    </Screen>
  );
}
