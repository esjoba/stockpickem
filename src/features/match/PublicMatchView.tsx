import { router } from "expo-router";

import {
  Button,
  Card,
  Divider,
  Points,
  Row,
  Stack,
  Text,
  countdown,
  localMoment,
  weekday,
} from "@/design";
import type { GameClock } from "@/game/clock";
import { initialsOf } from "@/game/myTeams";
import {
  lastFinishedWeek,
  matchDaily,
  publicMatch,
  publicMatchWeek,
  weekLabel,
  type PublicSide,
} from "@/game/publicGame";
import type { PublicTeamSave } from "@/state/store";
import { StockRow } from "@/features/StockRow";
import { MatchReplay } from "./MatchReplay";

/** The public team's heads-up this week, against a computer opponent holding none of its starters. */
export function PublicMatchView({
  clock,
  team,
}: {
  clock: GameClock;
  team: PublicTeamSave;
}) {
  const { market, phase, now } = clock;
  const key = publicMatchWeek(phase);
  const match = publicMatch(market, team, key, now);
  if (!match) return null;
  const { me, opponent, status, week } = match;
  const daily = matchDaily(market, match);

  return (
    <Stack gap="lg">
      <Stack gap="xxs">
        <Text variant="title">{`${weekLabel(key)}${status === "final" ? ", final" : status === "live" ? ", live" : ""}`}</Text>
        <Text variant="small" color="textMuted">
          {status === "upcoming"
            ? `Locks ${localMoment(week.lockAt)}, in ${countdown(week.lockAt.getTime() - now.getTime())}. ${opponent.name} starts ten stocks you don't.`
            : `You against ${opponent.name}, who started ten stocks you didn't. Public matches count for bragging rights; the leaderboard counts points.`}
        </Text>
      </Stack>

      {status !== "upcoming" && daily.days.length > 0 ? (
        <MatchReplay
          key={`${key}:${daily.days.length}`}
          autoplay={false}
          hideResult={status !== "final"}
          me={{
            name: me.name,
            initials: initialsOf(me.name),
            color: "sky",
            daily: daily.me,
          }}
          them={{
            name: opponent.name,
            initials: initialsOf(opponent.name),
            color: "coral",
            daily: daily.opponent,
          }}
          days={daily.days.map((d) => weekday(d))}
        />
      ) : null}

      {key !== lastFinishedWeek(now) ? (
        <Card
          gap="sm"
          onPress={() => router.push("/replay")}
          accessibilityLabel="Replay last week"
        >
          <Text variant="heading">Replay last week</Text>
          <Text variant="small" color="textMuted">
            See how your lineup would have done in the last full week, day by
            day.
          </Text>
        </Card>
      ) : null}

      <Lineup title="Your starters" side={me} />
      <Lineup title={`${opponent.name} starters`} side={opponent} />
    </Stack>
  );
}

function Lineup({ title, side }: { title: string; side: PublicSide }) {
  const parts = [...side.score.parts].sort(
    (a, b) => (b.points?.total ?? -Infinity) - (a.points?.total ?? -Infinity),
  );
  return (
    <Stack gap="xs">
      <Row justify="between">
        <Text variant="heading">{title}</Text>
        <Points value={side.score.total} />
      </Row>
      <Card padding="md" gap="none">
        {parts.map((p, i) => (
          <Stack key={p.symbol}>
            {i > 0 ? <Divider /> : null}
            <StockRow
              symbol={p.symbol}
              onPress={() => router.push(`/stock/${p.symbol}`)}
              right={<Points value={p.points?.total ?? null} />}
            />
          </Stack>
        ))}
      </Card>
    </Stack>
  );
}

export function NoTeamYet() {
  return (
    <Card gap="sm">
      <Text variant="heading">No team yet</Text>
      <Text variant="small" color="textMuted">
        Make a public team on the Team tab and you'll get a heads-up match every
        week.
      </Text>
      <Button label="Make a team" onPress={() => router.navigate("/")} />
    </Card>
  );
}
