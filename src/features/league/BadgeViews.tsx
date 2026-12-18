import { useMemo, useState } from 'react';
import { Pressable } from 'react-native';

import { isSplitSeason, previousSeasonOf, seasonLabel, splitSeason } from '@/domain/calendar';
import { Badge, Card, Chip, Divider, Row, SectionHeader, Segmented, Stack, Text, motion, pct } from '@/design';
import { BADGES, BADGE_INFO, badgeCounts, earnedBadges, type BadgeKey, type EarnedBadge } from '@/game/badges';
import { teamById, type League } from '@/game/league';
import { firstPlayableSeason, seasonContext, type SeasonContext } from '@/game/season';
import type { LeagueView } from '@/game/useLeague';
import { getSeason, useAppState } from '@/state/store';

import { TeamChip } from './TeamChip';

const n1 = (v: number | undefined) => Math.abs(v ?? 0).toFixed(1);

/** How a badge was earned, in a line: "Beat Theta Gang by 0.4 pts". */
export function badgeDetail(b: EarnedBadge, league: League): string {
  const vs = b.opponent ? teamById(league, b.opponent).name : '';
  switch (b.key) {
    case 'hotStreak':
      return `${b.value} wins in a row`;
    case 'iceCold':
      return `${b.value} losses in a row`;
    case 'icarus':
      return `${n1(b.value)} pts lower than Week ${b.week - 1}`;
    case 'phoenix':
      return `${n1(b.value)} pts higher than Week ${b.week - 1}`;
    case 'photoFinish':
      return `Beat ${vs} by ${Math.abs(b.value ?? 0).toFixed(2)} pts`;
    case 'comebackKid':
      return `Beat ${vs} from ${n1(b.value)} pts behind`;
    case 'marginCall':
      return `Lost to ${vs} by ${n1(b.value)} pts`;
    case 'badBeat':
      return `Scored ${n1(b.value)} and lost to ${vs}`;
    case 'giantKiller':
      return `Beat ${vs}, top of the table`;
    case 'johnCena':
      return `${b.symbol} ${pct(b.value, 1)}`;
    case 'topOfTheTape':
      return `${b.symbol} ${pct(b.value, 1)}, best in the S&P 500`;
    case 'calledIt':
      return `Hero ${b.symbol} scored ${n1(b.value)} pts`;
    case 'tenForTen':
      return 'Every starter up';
    case 'redWedding':
      return 'Every starter down';
    case 'paperHands':
      return `Let go of ${b.symbol}, then ${pct(b.value, 1)}`;
  }
}

/** A badge's name as a small label: filled for good news, red for bad, grey while nobody has earned it. */
export function BadgeLabel({ badge, count, earned = true }: { badge: BadgeKey; count?: number; earned?: boolean }) {
  const info = BADGE_INFO[badge];
  const label = count && count > 1 ? `${info.title} ×${count}` : info.title;
  return <Badge label={label} tone={!earned ? 'neutral' : info.good ? 'accent' : 'loss'} size="md" />;
}

/** The badges both teams earned in a final week, for the match view. */
export function MatchBadges({ ctx, now, week, teamIds }: { ctx: SeasonContext; now: Date; week: number; teamIds: readonly string[] }) {
  const earned = useMemo(() => earnedBadges(ctx, now).filter((b) => b.week === week && teamIds.includes(b.teamId)), [ctx, now, week, teamIds]);
  if (earned.length === 0) return null;
  return (
    <Card gap="sm">
      <Text variant="heading">Badges this week</Text>
      {earned.map((b, i) => (
        <Row key={`${b.key}:${b.teamId}:${b.symbol ?? i}`} gap="sm" align="center" wrap>
          <BadgeLabel badge={b.key} />
          <Text variant="small" color="textMuted" shrink>
            {`${teamById(ctx.league, b.teamId).name}: ${badgeDetail(b, ctx.league)}`}
          </Text>
        </Row>
      ))}
    </Card>
  );
}

type Show = 'badge' | 'team';

/** Every badge the league's teams earned in a season, by badge or by team, with every season before it. */
export function BadgesSection({ view }: { view: LeagueView }) {
  const { league, results, phase, market, now } = view;
  const app = useAppState();
  const [season, setSeason] = useState(results.season);
  const [show, setShow] = useState<Show>('badge');

  const seasons = useMemo(() => {
    // A league that plays two seasons a year numbers them by year and half.
    const split = isSplitSeason(results.season);
    const firstYear = firstPlayableSeason(market);
    let first = split ? splitSeason(firstYear, 1) : firstYear;
    if (league.firstSeason !== undefined && isSplitSeason(league.firstSeason) === split) first = Math.max(first, league.firstSeason);
    const list: number[] = [];
    for (let s = results.season; s >= Math.min(first, results.season); s = previousSeasonOf(s)) list.push(s);
    return list;
  }, [market, league.firstSeason, results.season]);

  const ctx = useMemo(
    () => (season === results.season ? results : seasonContext(league, season, phase, getSeason(app, league.id, season), market)),
    [season, results, league, phase, app, market],
  );
  const earned = useMemo(() => earnedBadges(ctx, now), [ctx, now]);

  return (
    <Stack gap="md">
      <SectionHeader
        title="Badges"
        info="Every team can earn a badge in any week, as many times as it happens. Badges are given out when a week ends at Friday's close."
        infoLabel="About badges"
        right={
          <Segmented<Show>
            options={[
              { value: 'badge', label: 'By badge' },
              { value: 'team', label: 'By team' },
            ]}
            value={show}
            onChange={setShow}
            accessibilityLabel="Show badges"
          />
        }
      />
      {seasons.length > 1 ? (
        <Row gap="sm" wrap>
          {seasons.map((s) => (
            <Chip key={s} label={seasonLabel(s)} selected={s === season} onPress={() => setSeason(s)} />
          ))}
        </Row>
      ) : null}
      {earned.length === 0 ? (
        <Text variant="small" color="textMuted">
          {`No badges in ${seasonLabel(season)} yet. The first ones are given out when a week ends.`}
        </Text>
      ) : null}
      {show === 'badge' ? <ByBadge earned={earned} league={league} /> : <ByTeam earned={earned} league={league} />}
    </Stack>
  );
}

function weeksLine(weeks: readonly number[]): string {
  const sorted = [...weeks].sort((a, b) => a - b);
  if (sorted.length === 1) return `Week ${sorted[0]}`;
  return `Weeks ${sorted.slice(0, -1).join(', ')} and ${sorted[sorted.length - 1]}`;
}

function ByBadge({ earned, league }: { earned: readonly EarnedBadge[]; league: League }) {
  const counts = useMemo(() => badgeCounts(earned), [earned]);
  return (
    <Stack gap="md">
      {counts.map((c) => (
        <BadgeCard key={c.key} badge={c.key} earned={earned.filter((b) => b.key === c.key)} teams={c.teams} league={league} />
      ))}
    </Stack>
  );
}

function BadgeCard({
  badge,
  earned,
  teams,
  league,
}: {
  badge: BadgeKey;
  earned: readonly EarnedBadge[];
  teams: ReadonlyArray<{ teamId: string; count: number }>;
  league: League;
}) {
  const info = BADGE_INFO[badge];
  const [open, setOpen] = useState(false);
  return (
    <Card gap="sm">
      <Row justify="between" align="start" gap="md">
        <Stack shrink gap="xxs">
          <BadgeLabel badge={badge} earned={earned.length > 0} />
          <Text variant="small" color={earned.length > 0 ? 'text' : 'textMuted'}>
            {info.flavour}
          </Text>
          <Text variant="caption" color="textMuted">
            {info.rule}
          </Text>
        </Stack>
        <Text variant="label" color="textMuted">
          {earned.length === 0 ? 'Not yet' : `×${earned.length}`}
        </Text>
      </Row>
      {teams.length > 0 ? (
        <>
          <Divider />
          <Row gap="lg" wrap>
            {teams.map((t) => (
              <TeamChip
                key={t.teamId}
                team={teamById(league, t.teamId)}
                size="sm"
                detail={`×${t.count}, ${weeksLine(earned.filter((b) => b.teamId === t.teamId).map((b) => b.week))}`}
              />
            ))}
          </Row>
          <Pressable
            onPress={() => setOpen(!open)}
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            style={({ pressed }) => ({ opacity: pressed ? motion.pressedOpacity : 1, alignSelf: 'flex-start' })}
          >
            <Text variant="caption" color="accent" weight="bold">
              {open ? 'Hide the weeks' : 'How each was earned'}
            </Text>
          </Pressable>
          {open ? (
            <Stack gap="xs">
              {earned.map((b, i) => (
                <Row key={i} gap="sm">
                  <Text variant="caption" color="textFaint">
                    {`Week ${b.week}`}
                  </Text>
                  <Text variant="caption" color="textMuted" shrink>
                    {`${teamById(league, b.teamId).name}: ${badgeDetail(b, league)}`}
                  </Text>
                </Row>
              ))}
            </Stack>
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

function ByTeam({ earned, league }: { earned: readonly EarnedBadge[]; league: League }) {
  const rows = league.teams
    .map((team) => {
      const mine = earned.filter((b) => b.teamId === team.id);
      return { team, mine };
    })
    .sort((a, b) => b.mine.length - a.mine.length);
  return (
    <Stack gap="md">
      {rows.map(({ team, mine }) => (
        <Card key={team.id} gap="sm">
          <TeamChip team={team} size="sm" detail={mine.length === 0 ? 'No badges yet' : `${mine.length} ${mine.length === 1 ? 'badge' : 'badges'}`} />
          <Row gap="xs" wrap>
            {BADGES.map(({ key }) => {
              const count = mine.filter((b) => b.key === key).length;
              return <BadgeLabel key={key} badge={key} count={count} earned={count > 0} />;
            })}
          </Row>
        </Card>
      ))}
    </Stack>
  );
}
