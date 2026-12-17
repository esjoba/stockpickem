import { router } from 'expo-router';

import { Card, Icon, Row, Screen, Stack, Text, TopBar, type IconName } from '@/design';
import { DEMO_TEAM_ID, canHaveDemoTeam } from '@/game/league';
import { demoStages } from '@/game/demoTeam';
import { PUBLIC_TEAM } from '@/game/myTeams';
import { actions, useAppState } from '@/state/store';

/** Where the team picker's "Create a new team" leads: a public team, or a team in a new or existing league. */
export default function NewTeamScreen() {
  const { publicTeam, profile, leagues } = useAppState();
  const offerDemo = canHaveDemoTeam(profile?.email) && !leagues.includes(DEMO_TEAM_ID);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <Screen header={<TopBar title="Create a new team" onBack={back} />}>
      <Stack gap="md">
        <Text color="textMuted">You can have one public team, and one team in each league you play in.</Text>
        {publicTeam ? null : (
          <Choice
            icon="ranking"
            title="Public team"
            detail="Any fourteen S&P 500 stocks, ranked against everyone on the public leaderboard, with a heads-up match each week."
            onPress={() => {
              actions.setActiveTeam(PUBLIC_TEAM);
              router.navigate('/');
            }}
          />
        )}
        <Choice
          icon="league"
          title="Create a league"
          detail="Start a league, invite your friends and draft your team in December."
          onPress={() => router.push('/create-league')}
        />
        <Choice
          icon="invite"
          title="Join a league"
          detail="Use the invite code a league's admin sent you, then draft your team with them."
          onPress={() => router.push('/join-league')}
        />
        {offerDemo ? (
          <Choice
            icon="play"
            title="Demo team"
            detail="A league team on its own clock in the 2026 season. Step from draft day through every week, then start over."
            onPress={() => {
              actions.addDemoTeam(DEMO_TEAM_ID, demoStages()[0].at);
              router.navigate('/');
            }}
          />
        ) : null}
        {publicTeam ? (
          <Text variant="small" color="textMuted">
            {`You already have a public team, ${publicTeam.name}.`}
          </Text>
        ) : null}
      </Stack>
    </Screen>
  );
}

function Choice({ icon, title, detail, onPress }: { icon: IconName; title: string; detail: string; onPress: () => void }) {
  return (
    <Card onPress={onPress} accessibilityLabel={title}>
      <Row gap="md">
        <Icon name={icon} color="accentText" />
        <Stack flex shrink gap="xxs">
          <Text variant="heading">{title}</Text>
          <Text variant="small" color="textMuted">
            {detail}
          </Text>
        </Stack>
        <Icon name="chevronRight" color="textMuted" />
      </Row>
    </Card>
  );
}
