import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Badge, Button, Card, Logo, Screen, Stack, Text, TextField, layout } from '@/design';
import { auth, isEmail } from '@/auth';
import { TextLink } from '@/features/auth/TextLink';

/** Asks for the email, then sends a link to choose a new password. */
export default function ForgotPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<{ email: string; devLink?: string } | null>(null);

  const submit = async () => {
    if (!isEmail(email)) return setError('Enter the email you signed up with.');
    setBusy(true);
    setError(undefined);
    const result = await auth.requestPasswordReset(email.trim());
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setSent({ email: email.trim(), devLink: result.value.devLink });
  };

  return (
    <Screen>
      <Stack gap="xl" width={layout.authFormWidth}>
        <Logo wordmark />
        {sent ? (
          <Stack gap="lg">
            <Stack gap="xs">
              <Text variant="display">Check your email</Text>
              <Text color="textMuted">{`If an account uses ${sent.email}, a link to choose a new password is on its way. Open it on this device. It works once.`}</Text>
            </Stack>
            {sent.devLink ? (
              <Card tone="sunken" gap="sm">
                <Badge label="DEV" tone="neutral" />
                <Text variant="small" color="textMuted">
                  Accounts are on this device until Supabase is connected, so no email goes out. Open the link here instead.
                </Text>
                <Button variant="secondary" label="Open the reset link" onPress={() => router.replace(sent.devLink as never)} />
              </Card>
            ) : null}
            <TextLink label="Back to sign in" onPress={() => router.replace('/signin')} />
          </Stack>
        ) : (
          <Stack gap="lg">
            <Stack gap="xs">
              <Text variant="display">Forgot your password?</Text>
              <Text color="textMuted">Enter your email and we will send you a link to choose a new one.</Text>
            </Stack>
            <TextField kind="email" label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" error={error} onSubmit={submit} autoFocus />
            <Button label="Send reset link" onPress={submit} loading={busy} block />
            <TextLink label="Back to sign in" align="center" onPress={() => (router.canGoBack() ? router.back() : router.replace('/signin'))} />
          </Stack>
        )}
      </Stack>
    </Screen>
  );
}
