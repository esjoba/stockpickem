import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { Button, Screen, Stack, Text, TextField, layout } from '@/design';
import { auth, isEmail } from '@/auth';

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!isEmail(email)) return setError('Enter the email you signed up with.');
    setBusy(true);
    setError(null);
    const result = await auth.signIn(email.trim());
    setBusy(false);
    if (!result.ok) return setError(result.error);
    router.replace({ pathname: '/check-email', params: { email: email.trim(), dev: result.value.devLink ?? '', kind: 'signin' } });
  };

  return (
    <Screen>
      <Stack gap="lg" width={layout.authFormWidth}>
        <Stack gap="xs">
          <Text variant="hero">Sign in</Text>
          <Text color="textMuted">We'll email you a link. No password to remember.</Text>
        </Stack>
        <TextField value={email} onChangeText={setEmail} placeholder="you@example.com" accessibilityLabel="Email" />
        {error ? (
          <Text variant="small" color="loss">
            {error}
          </Text>
        ) : null}
        <Button label={busy ? 'Sending' : 'Send me a link'} onPress={submit} disabled={busy} block />
        <Pressable onPress={() => router.replace('/signup')} accessibilityRole="link">
          <Text variant="label" color="accentText" align="center">
            Got an invite? Sign up
          </Text>
        </Pressable>
      </Stack>
    </Screen>
  );
}
