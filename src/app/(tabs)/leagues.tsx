import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { Avatar, Button, Card, Divider, Points, Row, Screen, Stack, Text, TextField, layout } from '@/design';
import { useGameClock } from '@/game/clock';
import { LEAGUES } from '@/game/league';
import { initialsOf } from '@/game/myTeams';
import { leaderboard, leaderboardSeason } from '@/game/publicGame';
import { useLeague } from '@/game/useLeague';
import { useAppState } from '@/state/store';
import { LeagueCard } from '@/features/league/LeagueCard';
import { SeasonClockCard } from '@/features/SeasonClockCard';

export default function LeaguesScreen() {
  const { leagues } = useAppState();
  const view = useLeague(LEAGUES[0].id);
  const inDemo = leagues.includes(LEAGUES[0].id);
  return (
    <Screen>
      <Stack gap="xl">
        <Stack gap="xs">
          <Text variant="display">Leagues</Text>
          <Text color="textMuted">Draft with friends and play them head to head each week, or take on everyone on the public leaderboard.</Text>
        </Stack>
        <Stack gap="md">
          <Text variant="heading">Your leagues</Text>
          {view && inDemo ? <LeagueCard view={view} /> : null}
          {!inDemo ? (
            <Text variant="small" color="textMuted">
              You're not in a league yet. A league is a group of friends who draft in December and play each other every week.
            </Text>
          ) : null}
          <JoinLeague />
        </Stack>
        <LeaderboardCard />
        {view ? <SeasonClockCard view={view} /> : null}
      </Stack>
    </Screen>
  );
}

function JoinLeague() {
  const [code, setCode] = useState('');
  const clean = code.trim();
  return (
    <Card tone="sunken" gap="sm">
      <Text variant="heading">Join a league</Text>
      <Text variant="small" color="textMuted">
        Leagues are invite only. Open the link in your invite email, or paste its code here.
      </Text>
      <Pressable onPress={() => router.push('/send-invite')} accessibilityRole="link">
        <Text variant="label" color="accentText">
          Invite a friend
        </Text>
      </Pressable>
      <Row gap="sm">
        <Stack flex>
          <TextField kind="code" value={code} onChangeText={setCode} placeholder="Invite code" accessibilityLabel="Invite code" />
        </Stack>
        <Button variant="secondary" label="Join" disabled={!clean} onPress={() => router.push(`/invite/${encodeURIComponent(clean)}`)} />
      </Row>
    </Card>
  );
}

function LeaderboardCard() {
  const { market, phase, now } = useGameClock();
  const { publicTeam } = useAppState();
  const season = leaderboardSeason(phase);
  const rows = leaderboard(market, season, now, publicTeam);
  const top = rows.slice(0, 5);
  const me = rows.find((r) => r.isUser);
  const shown = me && !top.includes(me) ? [...top, me] : top;
  return (
    <Stack gap="md">
      <Text variant="heading">{`Public leaderboard ${season}`}</Text>
      <Card padding="md" gap="none" onPress={() => router.push('/leaderboard')} accessibilityLabel="Open the public leaderboard">
        {shown.map((r, i) => (
          <Stack key={r.id}>
            {i > 0 ? <Divider /> : null}
            <Row gap="md" paddingY="sm">
              <Stack width={layout.rankColumn}>
                <Text variant="label" color={r.isUser ? 'accentText' : 'textMuted'} tabular>
                  {r.weeksPlayed > 0 ? String(r.rank) : '–'}
                </Text>
              </Stack>
              <Avatar initials={initialsOf(r.name)} color={r.isUser ? 'sky' : 'indigo'} size="sm" ring={r.isUser} />
              <Stack flex shrink>
                <Text variant="label" numberOfLines={1}>
                  {r.name}
                </Text>
                <Text variant="caption" color="textMuted">
                  {r.manager}
                </Text>
              </Stack>
              <Points value={r.weeksPlayed > 0 ? r.total : null} />
            </Row>
          </Stack>
        ))}
      </Card>
      {!publicTeam ? (
        <Text variant="small" color="textMuted">
          Make a public team on the Team tab to get on the board.
        </Text>
      ) : null}
    </Stack>
  );
}
