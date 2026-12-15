import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';

import { Avatar, Button, Card, Divider, Icon, Meter, Points, Row, Screen, Stack, Text, TextField, TickerBadge, type IconName } from '@/design';
import { getStock } from '@/data/universe';
import { fromWeekKey } from '@/domain/roster';
import { useGameClock } from '@/game/clock';
import { PUBLIC_TEAM } from '@/game/myTeams';
import { publicEditWeek, suggestedRoster, weekLabel } from '@/game/publicGame';
import { actions, useAppState } from '@/state/store';

type Step = 'team' | 'leagues' | 'draft' | 'matchups';
const STEPS: Step[] = ['team', 'leagues', 'draft', 'matchups'];

/**
 * The first-run tour. It starts by making a team, straight into last week
 * replayed against a computer opponent, then shows leagues, the draft and
 * weekly matchups.
 */
export default function OnboardingScreen() {
  const params = useLocalSearchParams<{ step?: Step }>();
  const step: Step = STEPS.includes(params.step as Step) ? (params.step as Step) : 'team';
  const index = STEPS.indexOf(step);
  const go = (next: Step) => router.replace({ pathname: '/onboarding', params: { step: next } });
  const finish = () => {
    actions.setOnboarded(true);
    router.replace('/');
  };
  const nextStep = index < STEPS.length - 1 ? () => go(STEPS[index + 1]) : finish;

  return (
    <Screen
      footer={
        step === 'team' ? undefined : (
          <Button block label={index === STEPS.length - 1 ? 'Start playing' : 'Next'} onPress={nextStep} />
        )
      }
    >
      <Stack gap="xl">
        <Meter value={(index + 1) / STEPS.length} />
        {step === 'team' ? <TeamStep onNext={() => go('leagues')} /> : null}
        {step === 'leagues' ? (
          <Tour
            icon="trophy"
            title="Join a league"
            body="A league is you and up to nine friends. Leagues are invite only: open the link a friend sends you, and their league shows up on the Leagues tab. You can play the public leaderboard and as many leagues as you like, with a separate team in each."
            visual={<LeagueVisual />}
          />
        ) : null}
        {step === 'draft' ? (
          <Tour
            icon="grid"
            title="Draft in December"
            body="Every December each league holds a snake draft for the season ahead. Once a stock is taken, no one else in the league can have it. Each sector has spots in line with its share of the S&P 500, so the one utility you pick had better be a good one."
            visual={<DraftVisual />}
          />
        ) : null}
        {step === 'matchups' ? (
          <Tour
            icon="bolt"
            title="Head to head, every week"
            body="Each week you face one team in your league. Lineups lock when Tokyo opens on Monday, and the week ends at the New York close on Friday. Follow it live on the Match tab, and swap in free agents for next week from the Team tab."
            visual={<MatchVisual />}
          />
        ) : null}
        {step !== 'team' ? (
          <Button variant="quiet" label="Skip the tour" onPress={finish} />
        ) : null}
      </Stack>
    </Screen>
  );
}

function TeamStep({ onNext }: { onNext: () => void }) {
  const { market, phase } = useGameClock();
  const { profile, publicTeam } = useAppState();
  const [name, setName] = useState(profile?.teamName ?? '');
  const start = publicEditWeek(phase);
  const roster = useMemo(() => suggestedRoster(market, fromWeekKey(start).season), [market, start]);

  const make = () => {
    actions.createPublicTeam({ name: name.trim() || 'My Team', startWeek: start, start: roster, lineups: {}, transactions: [] });
    actions.setActiveTeam(PUBLIC_TEAM);
    router.replace({ pathname: '/replay', params: { next: 'onboarding' } });
  };

  return (
    <Stack gap="lg">
      <Tour
        icon="users"
        title="Set your team for the week"
        body={`Your team is fourteen S&P 500 stocks, and ten start each week. It plays the public leaderboard against everyone, from ${weekLabel(start)}. Here's a team to start with. Swap any stock later on the Team tab.`}
      />
      <TextField kind="name" value={name} onChangeText={setName} placeholder="Team name" accessibilityLabel="Team name" />
      <Row gap="xs" wrap>
        {roster.map((s) => (
          <TickerBadge key={s} symbol={s} sector={getStock(s).sector} />
        ))}
      </Row>
      {publicTeam ? (
        <Button label="Next" onPress={onNext} block />
      ) : (
        <Button label="Make my team and play last week" icon="play" onPress={make} block />
      )}
    </Stack>
  );
}

function Tour({ icon, title, body, visual }: { icon: IconName; title: string; body: string; visual?: ReactNode }) {
  return (
    <Stack gap="lg">
      <Stack gap="sm">
        <Row gap="sm">
          <Icon name={icon} color="accentText" />
          <Text variant="display">{title}</Text>
        </Row>
        <Text color="textMuted">{body}</Text>
      </Stack>
      {visual}
    </Stack>
  );
}

function LeagueVisual() {
  const rows: Array<[string, 'violet' | 'coral' | 'teal', string]> = [
    ['Diamond Hands', 'violet', '7-2'],
    ['Buy The Dip', 'coral', '6-3'],
    ['Index Huggers', 'teal', '5-4'],
  ];
  return (
    <Card padding="md" gap="none">
      {rows.map(([name, color, rec], i) => (
        <Stack key={name}>
          {i > 0 ? <Divider /> : null}
          <Row gap="md" paddingY="sm">
            <Text variant="label" color="textMuted">
              {String(i + 1)}
            </Text>
            <Avatar initials={name.split(' ').map((w) => w[0]).join('').slice(0, 2)} color={color} size="sm" />
            <Stack flex>
              <Text variant="label">{name}</Text>
            </Stack>
            <Text variant="label" tabular>
              {rec}
            </Text>
          </Row>
        </Stack>
      ))}
    </Card>
  );
}

function DraftVisual() {
  const picks = ['NVDA', 'MSFT', 'AAPL', 'AMZN', 'GOOGL', 'JPM', 'LLY', 'V', 'XOM', 'COST'];
  return (
    <Card padding="md" gap="sm">
      <Text variant="label">Round 1</Text>
      <Row gap="xs" wrap>
        {picks.map((s) => (
          <TickerBadge key={s} symbol={s} sector={getStock(s).sector} />
        ))}
      </Row>
      <Text variant="caption" color="textMuted">
        Round 2 runs back the other way, so the last pick of round 1 gets the first pick of round 2.
      </Text>
    </Card>
  );
}

function MatchVisual() {
  return (
    <Card gap="md">
      <Row justify="between">
        <Row gap="sm">
          <Avatar initials="YT" color="sky" size="md" ring />
          <Points value={18.4} variant="title" />
        </Row>
        <Text variant="caption" color="textFaint">
          Thursday close
        </Text>
        <Row gap="sm">
          <Points value={15.9} variant="title" />
          <Avatar initials="MC" color="indigo" size="md" />
        </Row>
      </Row>
      <Meter value={0.54} />
    </Card>
  );
}
