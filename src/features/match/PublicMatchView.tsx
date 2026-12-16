import { router } from "expo-router";
import { useMemo, useState } from "react";

import {
  Badge,
  Button,
  Card,
  Row,
  WeekPicker,
  Stack,
  Text,
  countdown,
  localMoment,
  weekday,
} from "@/design";
import { seasonWeeks } from "@/domain/calendar";
import { fromWeekKey, weekKey } from "@/domain/roster";
import type { GameClock } from "@/game/clock";
import { initialsOf } from "@/game/myTeams";
import {
  lastFinishedWeek,
  matchDaily,
  publicMatch,
  publicMatchWeek,
} from "@/game/publicGame";
import type { PublicTeamSave } from "@/state/store";
import { HeadToHead } from "./HeadToHead";
import { MatchReplay } from "./MatchReplay";
import { openStock } from '@/features/stock/openStock';

/** The public team's heads-up this week, against a computer opponent holding none of its starters. */
export function PublicMatchView({
  clock,
  team,
}: {
  clock: GameClock;
  team: PublicTeamSave;
}) {
  const { market, phase, now } = clock;
  const latest = publicMatchWeek(phase);
  const [key, setKey] = useState(latest);
  const options = useMemo(() => publicWeekOptions(team, now, latest), [team, now, latest]);
  const match = publicMatch(market, team, key, now);
  if (!match) return null;
  const { me, opponent, status, week } = match;
  const daily = matchDaily(market, match);
  const current = phase.kind === "offseason" ? undefined : { season: phase.season, week: phase.week.week };

  return (
    <Stack gap="lg">
      <WeekPicker
        options={options}
        value={fromWeekKey(key)}
        onChange={(w) => setKey(weekKey(w.season, w.week))}
        current={current}
      />
      <Stack gap="sm">
        <Row justify="end">
          <Badge
            label={status === "live" ? "LIVE" : status === "final" ? "FINAL" : "UPCOMING"}
            tone={status === "live" ? "live" : status === "final" ? "neutral" : "accent"}
          />
        </Row>
        {status === "upcoming" ? (
          <Text variant="small" color="textMuted">
            {`Lineups lock ${localMoment(week.lockAt)}, in ${countdown(week.lockAt.getTime() - now.getTime())}.`}
          </Text>
        ) : null}
      </Stack>

      <HeadToHead
        left={{
          name: me.name,
          detail: "You",
          initials: initialsOf(me.name),
          color: "sky",
          mine: true,
          score: me.score,
        }}
        right={{
          name: opponent.name,
          detail: opponent.manager,
          initials: initialsOf(opponent.name),
          color: "coral",
          score: opponent.score,
        }}
        onStockPress={(s) => openStock(s)}
      />

      {status !== "upcoming" && daily.days.length > 0 ? (
        <MatchReplay
          key={`${key}:${daily.days.length}`}
          autoplay={false}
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
          days={week.days.map((d) => weekday(d))}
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

    </Stack>
  );
}

/** Weeks the Match tab can show: from the team's first week (or last week's replay, if earlier) to now. */
function publicWeekOptions(team: PublicTeamSave, now: Date, latest: number) {
  const first = Math.min(team.startWeek, lastFinishedWeek(now));
  const from = fromWeekKey(first);
  const to = fromWeekKey(Math.max(first, latest));
  const list: Array<{ season: number; weeks: number[] }> = [];
  for (let season = from.season; season <= to.season; season++) {
    const all = seasonWeeks(season).map((w) => w.week);
    const weeks = all.filter((w) => (season > from.season || w >= from.week) && (season < to.season || w <= to.week));
    if (weeks.length > 0) list.push({ season, weeks });
  }
  return list;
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
