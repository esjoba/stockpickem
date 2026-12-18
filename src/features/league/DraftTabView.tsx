import { router } from 'expo-router';

import { Avatar, Badge, Button, Card, Row, Stack, Text, countdown, localMoment } from '@/design';
import { redraftMonth, seasonLabel } from '@/domain/calendar';
import { draftRoomOpensAt, draftStartsAt, nextDraftSeason, teamById, userTeam } from '@/game/league';
import type { LeagueView } from '@/game/useLeague';
import { DraftBoard } from '@/features/draft/DraftBoard';

/**
 * The league's draft: the full board once it is done, and before that the
 * way into the draft room, which opens ten minutes before the draft starts.
 */
export function DraftTabView({ view }: { view: LeagueView }) {
  const { league, openDraft, results } = view;
  const draft = openDraft && openDraft.status !== 'complete' ? openDraft : undefined;
  // The newest finished draft: this December's once it is done, else the one the season was played with.
  const done = openDraft?.status === 'complete' ? openDraft : results.draft.status === 'complete' ? results.draft : undefined;

  return (
    <Stack gap="lg">
      {draft ? <DraftRoomCard view={view} /> : null}
      {done ? (
        <Stack gap="xs">
          <Text variant="heading">{`${seasonLabel(done.season)} draft board`}</Text>
          <Text variant="caption" color="textMuted">
            Teams across, rounds down. The order snakes back each round.
          </Text>
          <DraftBoard league={league} draft={done} />
        </Stack>
      ) : null}
      {!draft && !done ? (
        <Card tone="sunken" gap="xs">
          <Text variant="heading">No draft yet</Text>
          <Text variant="small" color="textMuted">
            {`The draft happens in ${redraftMonth(nextDraftSeason(view.phase))}, before the season starts. Its board shows up here.`}
          </Text>
        </Card>
      ) : null}
    </Stack>
  );
}

function DraftRoomCard({ view }: { view: LeagueView }) {
  const { league, now, phase } = view;
  const draft = view.openDraft!;
  const me = userTeam(league);
  const s = league.settings;
  const startsAt = draftStartsAt(league);
  const opensAt = draftRoomOpensAt(startsAt);
  const live = draft.status === 'live';
  const open = live || opensAt === undefined || now.getTime() >= opensAt;
  const when =
    startsAt === undefined
      ? "The admin hasn't set a time yet, so the room is open now."
      : now.getTime() < startsAt
        ? `Starts ${localMoment(new Date(startsAt))}, in ${countdown(startsAt - now.getTime())}.`
        : `Started ${localMoment(new Date(startsAt))}.`;

  return (
    <Card tone={open ? 'accent' : 'plain'}>
      <Row justify="between" align="start" gap="sm">
        <Stack shrink gap="xxs">
          <Text variant="title">{`${seasonLabel(draft.season)} draft`}</Text>
          <Text variant="small" color="textMuted">
            {when}
          </Text>
        </Stack>
        {live ? <Badge label={`LIVE ${draft.picks.length}/${draft.total}`} tone="live" /> : null}
      </Row>
      <Text variant="small" color="textMuted">
        {`A snake draft over ${s.rosterSize} rounds, ${s.pickSeconds} seconds a pick. It has to finish before Week 1 locks${phase.kind === 'offseason' ? ` ${localMoment(phase.firstLock)}` : ''}.`}
      </Text>
      <Stack gap="xs">
        <Text variant="caption" color="textFaint">
          Draft order
        </Text>
        <Row gap="sm" wrap>
          {draft.order.map((tid, i) => {
            const t = teamById(league, tid);
            return (
              <Row key={tid} gap="xs" accessibilityLabel={`${i + 1}. ${t.name}`}>
                <Text variant="caption" color="textMuted" tabular>
                  {i + 1}
                </Text>
                <Avatar initials={t.initials} color={t.color} size="sm" ring={t.isUser} />
              </Row>
            );
          })}
        </Row>
        <Text variant="caption" color="textMuted">
          {`You pick ${draft.order.indexOf(me.id) + 1} of ${draft.order.length} in round 1.`}
        </Text>
      </Stack>
      <Button
        block
        icon={open ? 'arrowRight' : 'lock'}
        label="Go to draft"
        disabled={!open}
        onPress={() => router.push(`/league/${league.id}/draft`)}
      />
      {!open && opensAt !== undefined ? (
        <Text variant="caption" color="textMuted" align="center">
          {`The draft room opens 10 minutes before the start, in ${countdown(opensAt - now.getTime())}.`}
        </Text>
      ) : null}
    </Card>
  );
}
