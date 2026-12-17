import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { Avatar, Button, Card, Divider, Icon, Row, Stack, Text, toast } from '@/design';
import { getStock } from '@/data/universe';
import { swapInLineup } from '@/domain/roster';
import { useGameClock } from '@/game/clock';
import { PUBLIC_TEAM, type MyTeam } from '@/game/myTeams';
import { computerAnswer } from '@/game/trades';
import { actions, useAppState } from '@/state/store';
import { offerTrade } from '@/online/sync';
import { StockRow } from '@/features/StockRow';
import { SECTOR_LABEL } from '@/features/SectorIcon';

import { useStockStanding, type TeamSetup } from './useStockStanding';

type Mode = 'buy' | 'trade' | null;

/**
 * Buy, sell or trade for a stock from its page, for the team the page acts for.
 * One button: green Buy when it's free, red Sell when the team has it, and
 * Suggest trade when another team in the league owns it.
 */
export function StockActions({ symbol, leagueId }: { symbol: string; leagueId?: string }) {
  const standing = useStockStanding(symbol, leagueId);
  const { market } = useGameClock();
  const [mode, setMode] = useState<Mode>(null);
  const [give, setGive] = useState<string | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const app = useAppState();

  // A different stock or team starts over.
  const teamKey = 'setup' in standing ? standing.setup.team.key : 'team' in standing ? standing.team.key : '';
  useEffect(() => {
    setMode(null);
    setGive(null);
    setAnswer(null);
  }, [symbol, teamKey]);

  const name = getStock(symbol).name;

  if (standing.kind === 'noTeam') {
    return (
      <Card gap="sm">
        <Text variant="label">Make a team to buy stocks</Text>
        <Text variant="small" color="textMuted">
          {`Your public team can hold any S&P 500 stock, ${symbol} included. Leagues draft theirs in December.`}
        </Text>
        <Button variant="secondary" size="sm" label="Make a team" onPress={() => router.navigate('/')} />
      </Card>
    );
  }
  if (standing.kind === 'drafting') {
    return (
      <Card tone="sunken">
        <Text variant="label">{standing.text}</Text>
      </Card>
    );
  }
  if (standing.kind === 'locked') {
    return (
      <Card gap="sm">
        <TeamLine team={standing.team} />
        <Text variant="small" color="textMuted">
          {standing.mine
            ? `${symbol} is on your team. Rosters are locked until the next draft.`
            : standing.owner
              ? `${standing.owner.name}, managed by ${standing.owner.manager}, owns ${symbol}. Rosters are locked until the next draft.`
              : `Rosters are locked until the next draft.`}
        </Text>
      </Card>
    );
  }

  const { setup } = standing;
  const cancel = () => {
    setMode(null);
    setGive(null);
  };

  if (standing.kind === 'mine') {
    return (
      <Card gap="md">
        <TeamLine team={setup.team} />
        <Row gap="xs">
          <Icon name="check" size="sm" color="gain" />
          <Text variant="small" color="textMuted">
            {`On your team, ${standing.starter ? 'starting' : 'on the bench'}${setup.hero === symbol ? ' as this week’s hero' : ''}.`}
          </Text>
        </Row>
        <Button
          block
          tone="loss"
          icon="sell"
          label="Sell"
          accessibilityLabel={`Sell ${symbol}`}
          onPress={() => router.push(`/swap?team=${setup.team.key}&drop=${symbol}`)}
        />
        <Text variant="caption" color="textMuted">
          Pick the stock that takes its place next. Changes count from the next week that hasn't locked.
        </Text>
      </Card>
    );
  }

  if (standing.kind === 'open') {
    const confirm = () => {
      if (!give) return;
      const tx = { week: setup.week, drop: give, add: symbol, at: Date.now() };
      const starters = swapInLineup(setup.starters, give, symbol);
      if (setup.team.key === PUBLIC_TEAM) actions.swapPublicStock(tx, starters);
      else actions.swapStock(setup.team.key, setup.season, tx, starters);
      keepHero(setup, give, symbol);
      toast(`Bought ${symbol}, sold ${give}. Counts from next lock.`);
      cancel();
    };
    const none = standing.give.length === 0;
    return (
      <Card gap="md">
        <TeamLine team={setup.team} />
        {mode === 'buy' ? (
          <GivePicker
            title={`Sell one to make room for ${symbol}`}
            note={
              standing.fullSector
                ? `Your ${SECTOR_LABEL[standing.fullSector]} spots are full, so only one of those stocks can make way.`
                : 'Only stocks that keep your sector limits are listed. A starter sold is replaced in the lineup by the new stock.'
            }
            options={standing.give}
            setup={setup}
            choice={give}
            onChoice={setGive}
          />
        ) : (
          <Text variant="small" color="textMuted">
            {none
              ? `Not on your team. No stock on it can make way for ${name} within the sector limits.`
              : `Not on your team. ${setup.leagueId ? 'No other team owns it. ' : ''}Buy it by selling one of yours.`}
          </Text>
        )}
        <Button
          block
          tone="gain"
          icon="buy"
          disabled={none || (mode === 'buy' && !give)}
          label={mode !== 'buy' ? 'Buy' : give ? `Buy ${symbol}, sell ${give}` : 'Pick a stock to sell'}
          accessibilityLabel={mode !== 'buy' ? `Buy ${symbol}` : undefined}
          onPress={mode === 'buy' ? confirm : () => setMode('buy')}
        />
        {mode === 'buy' ? <Button variant="quiet" size="sm" label="Cancel" onPress={cancel} /> : null}
      </Card>
    );
  }

  // Owned by another team in the league.
  const { owner } = standing;
  const offerLeague = setup.leagueId;
  const pending = owner.human && offerLeague ? app.online[offerLeague]?.offers.find((o) => o.status === 'open' && o.toTeam === owner.id && o.get === symbol && o.season === setup.season) : undefined;
  const offer = async () => {
    if (!give) return;
    // Another manager answers for themselves, in their own app.
    if (owner.human && offerLeague) {
      setSending(true);
      const sent = await offerTrade(offerLeague, setup.season, setup.week, owner.id, give, symbol);
      setSending(false);
      if (!sent.ok) return setAnswer(sent.error);
      toast(`Offer sent to ${owner.manager}: ${give} for ${symbol}. It counts once they accept.`);
      setAnswer(null);
      cancel();
      return;
    }
    const reply = computerAnswer(market, setup.season, setup.scoring, give, symbol);
    if (!reply.accept) {
      setAnswer(
        `${owner.manager} said no. ${symbol} scored ${reply.asked.toFixed(1)} points a week last season, ${give} ${reply.offered.toFixed(1)}. Offer a stock that scored at least as much.`,
      );
      setGive(null);
      return;
    }
    const at = Date.now();
    actions.trade(setup.team.key, setup.season, { week: setup.week, team: owner.id, give, get: symbol, at }, swapInLineup(setup.starters, give, symbol));
    keepHero(setup, give, symbol);
    toast(`${owner.manager} took the trade: ${symbol} for ${give}. Counts from next lock.`);
    setAnswer(null);
    cancel();
  };
  const none = standing.give.length === 0;
  return (
    <Card gap="md">
      <TeamLine team={setup.team} />
      <Row gap="sm">
        <Avatar initials={owner.initials} color={owner.color} size="sm" />
        <Stack shrink gap="xxs">
          <Text variant="label">{`Owned by ${owner.manager}`}</Text>
          <Text variant="caption" color="textMuted">
            {owner.name}
          </Text>
        </Stack>
      </Row>
      {mode === 'trade' ? (
        <GivePicker
          title={`Offer ${owner.manager} one of yours for ${symbol}`}
          note="Only trades that keep both teams within their sector limits are listed."
          options={standing.give}
          setup={setup}
          choice={give}
          onChoice={(s) => {
            setAnswer(null);
            setGive(s);
          }}
        />
      ) : (
        <Text variant="small" color="textMuted">
          {none
            ? `No stock of yours could go to ${owner.manager} for ${symbol} within both teams' sector limits.`
            : `Suggest a trade: one of your stocks for ${symbol}.`}
        </Text>
      )}
      {answer ? (
        <Card tone="sunken" padding="md">
          <Text variant="small">{answer}</Text>
        </Card>
      ) : null}
      {pending ? (
        <Card tone="sunken" padding="md">
          <Text variant="small">{`You offered ${pending.give} for ${symbol}. ${owner.manager} hasn't answered yet.`}</Text>
        </Card>
      ) : null}
      <Button
        block
        icon="trade"
        loading={sending}
        disabled={none || (mode === 'trade' && !give)}
        label={mode !== 'trade' ? 'Suggest trade' : give ? `Offer ${give} for ${symbol}` : 'Pick a stock to offer'}
        onPress={mode === 'trade' ? offer : () => setMode('trade')}
      />
      {mode === 'trade' ? <Button variant="quiet" size="sm" label="Cancel" onPress={cancel} /> : null}
    </Card>
  );
}

/** The new stock takes over as hero when it replaces the hero. */
function keepHero(setup: TeamSetup, drop: string, add: string) {
  if (setup.hero !== drop) return;
  if (setup.team.key === PUBLIC_TEAM) actions.setPublicHero(setup.week, add);
  else actions.setHero(setup.team.key, setup.season, setup.week, add);
}

/** Which team the page acts for. */
function TeamLine({ team }: { team: MyTeam }) {
  return (
    <Row gap="sm">
      <Avatar initials={team.initials} color={team.color} size="sm" ring />
      <Stack shrink gap="xxs">
        <Text variant="label">{team.name}</Text>
        <Text variant="caption" color="textMuted">
          {team.where}
        </Text>
      </Stack>
    </Row>
  );
}

function GivePicker({
  title,
  note,
  options,
  setup,
  choice,
  onChoice,
}: {
  title: string;
  note: string;
  options: string[];
  setup: TeamSetup;
  choice: string | null;
  onChoice: (s: string | null) => void;
}) {
  return (
    <Stack gap="xs">
      <Text variant="heading">{title}</Text>
      <Text variant="caption" color="textMuted">
        {note}
      </Text>
      <Stack>
        {options.map((s, i) => (
          <Stack key={s}>
            {i > 0 ? <Divider /> : null}
            <StockRow
              symbol={s}
              onPress={() => onChoice(choice === s ? null : s)}
              right={
                <Row gap="sm">
                  {setup.starters.includes(s) ? (
                    <Text variant="caption" color="textMuted">
                      Starter
                    </Text>
                  ) : null}
                  {choice === s ? <Icon name="check" color="accentText" /> : null}
                </Row>
              }
            />
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
}
