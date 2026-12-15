import { router, useLocalSearchParams } from 'expo-router';

import { Screen, Text, TopBar } from '@/design';

/** Opens an invite. Replaced by the full invite flow. */
export default function InviteScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return (
    <Screen header={<TopBar title="Invite" onBack={() => router.replace('/leagues')} />}>
      <Text color="textMuted">{`Invite ${code}`}</Text>
    </Screen>
  );
}
