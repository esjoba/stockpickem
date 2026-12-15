import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button, Logo, Screen, Stack, Text, TextField, layout, toast } from '@/design';
import { auth, passwordProblem } from '@/auth';
import { actions } from '@/state/store';
import { TextLink } from '@/features/auth/TextLink';

/** Opened from the reset email: choose a new password and land signed in. */
export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<Record<string, string>>();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const problem = passwordProblem(password);
    if (problem) return setError(problem);
    setBusy(true);
    setError(undefined);
    const result = await auth.completePasswordReset(params, password);
    setBusy(false);
    if (!result.ok) return setError(result.error);
    actions.signedIn(result.value.profile);
    toast('Password updated. You are signed in.');
    router.replace('/');
  };

  return (
    <Screen>
      <Stack gap="xl" width={layout.authFormWidth}>
        <Logo wordmark />
        <Stack gap="xs">
          <Text variant="display">Choose a new password</Text>
          <Text color="textMuted">Use at least 8 characters. A password manager can make one for you.</Text>
        </Stack>
        <TextField kind="newPassword" label="New password" value={password} onChangeText={setPassword} error={error} onSubmit={submit} autoFocus />
        <Button label="Save password" onPress={submit} loading={busy} block />
        <TextLink label="Ask for a new link" align="center" onPress={() => router.replace('/forgot-password')} />
      </Stack>
    </Screen>
  );
}
