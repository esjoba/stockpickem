import { useState } from 'react';

import { Button, Card, Row, Stack, Text, toast } from '@/design';
import { checkTrade, stockList } from '@/domain/roster';
import { teamById, userTeam } from '@/game/league';
import { editableWeek, rosterFor } from '@/game/season';
import type { LeagueView } from '@/game/useLeague';
import { answerTrade } from '@/online/sync';
import { useAppState, type TradeOffer } from '@/state/store';

/**
 * Trades between managers in a league played online: offers to the user, to
 * accept or decline, and the user's own offers still waiting for an answer.
 */
export function TradeOffers({ view }: { view: LeagueView }) {
  const { league, ctx, phase } = view;
  const app = useAppState();
  const offers = app.online[league.id]?.offers ?? [];
  const me = userTeam(league);
  const open = offers.filter((o) => o.status === 'open' && o.season === ctx.season && (o.toTeam === me.id || o.fromTeam === me.id));
  if (!open.length) return null;
  const week = editableWeek(ctx, phase);
  return (
    <Card gap="md">
      <Text variant="heading">Trade offers</Text>
      {open.map((o) => (
        <Offer key={o.id} offer={o} view={view} week={week} />
      ))}
    </Card>
  );
}

function Offer({ offer, view, week }: { offer: TradeOffer; view: LeagueView; week: number | undefined }) {
  const { league, ctx } = view;
  const me = userTeam(league);
  const [busy, setBusy] = useState(false);
  const toMe = offer.toTeam === me.id;
  const other = teamById(league, toMe ? offer.fromTeam : offer.toTeam);

  const answer = async (status: 'accepted' | 'declined' | 'withdrawn') => {
    setBusy(true);
    const result = await answerTrade(offer.id, status, week);
    setBusy(false);
    if (!result.ok) return toast(result.error);
    if (status === 'accepted') toast(`Trade done: ${stockList(offer.give)} for ${stockList(offer.get)}. It counts from Week ${Math.max(offer.week, week ?? offer.week)}.`);
    else if (status === 'declined') toast(`You turned down ${other.manager}'s offer.`);
    else toast('Offer withdrawn.');
  };

  if (!toMe) {
    return (
      <Row gap="sm" justify="between">
        <Stack shrink gap="xxs">
          <Text variant="label">{`Your ${stockList(offer.give)} for ${stockList(offer.get)}`}</Text>
          <Text variant="caption" color="textMuted">
            {`Waiting for ${other.manager}, ${other.name}`}
          </Text>
        </Stack>
        <Button size="sm" variant="quiet" label="Withdraw" loading={busy} onPress={() => answer('withdrawn')} />
      </Row>
    );
  }

  // Both rosters must still hold their stock and keep their sector limits in the week it would count from.
  const from = week === undefined ? undefined : Math.max(offer.week, week);
  const check =
    from === undefined
      ? { ok: false as const, reason: 'Rosters are locked right now. Answer once the week is played.' }
      : checkTrade(offer.give, offer.get, rosterFor(ctx, offer.fromTeam, from), rosterFor(ctx, me.id, from), league.settings);
  return (
    <Stack gap="sm">
      <Stack gap="xxs">
        <Text variant="label">{`${other.manager} offers ${stockList(offer.give)} for your ${stockList(offer.get)}`}</Text>
        <Text variant="caption" color="textMuted">
          {check.ok ? `${other.name}. It counts from Week ${from} if you accept.` : `${other.name}. This trade can't go through now: ${check.reason.charAt(0).toLowerCase()}${check.reason.slice(1)}.`}
        </Text>
      </Stack>
      <Row gap="sm">
        <Button size="sm" variant="secondary" tone="gain" icon="trade" label="Accept" disabled={!check.ok} loading={busy} onPress={() => answer('accepted')} />
        <Button size="sm" variant="quiet" label="Decline" disabled={busy} onPress={() => answer('declined')} />
      </Row>
    </Stack>
  );
}
