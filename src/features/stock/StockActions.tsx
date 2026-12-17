import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button, Card, ConfirmDialog, Dialog, Divider, Icon, Row, Stack, Text, toast } from '@/design';
import { getStock } from '@/data/universe';
import { starterCaps } from '@/domain/lineup';
import { buyIntoLineup, fromWeekKey, sellFromLineup, swapInLineup, type Transaction } from '@/domain/roster';
import { useGameClock } from '@/game/clock';
import { PUBLIC_TEAM } from '@/game/myTeams';
import { computerAnswer } from '@/game/trades';
import { actions, useAppState, type PendingOrder } from '@/state/store';
import { offerTrade } from '@/online/sync';
import { StockRow } from '@/features/StockRow';
import { SECTOR_LABEL } from '@/features/SectorIcon';

import { useStockStanding, type StockStanding, type TeamSetup } from './useStockStanding';

type Open = 'buy' | 'sell' | 'trade' | null;

/** Where a stock stands for the user's team, and which window is open to change that. */
export interface StockTrade {
  symbol: string;
  standing: StockStanding;
  open: Open;
  setOpen: (o: Open) => void;
}

/** Buying, selling and trading a stock from its page, for the team the page acts for. */
export function useStockTrade(symbol: string, leagueId?: string): StockTrade {
  const standing = useStockStanding(symbol, leagueId);
  const [open, setOpen] = useState<Open>(null);
  // A different stock or team closes the window.
  const teamKey = 'setup' in standing ? standing.setup.team.key : 'team' in standing ? standing.team.key : '';
  useEffect(() => setOpen(null), [symbol, teamKey]);
  return { symbol, standing, open, setOpen };
}

/**
 * The stock's place in the user's game, under its name: whose team it is on.
 * The team the page acts for is named in the windows, where it matters.
 */
export function StockOwnerLine({ trade }: { trade: StockTrade }) {
  const { standing } = trade;
  const text = ownerText(standing);
  if (!text) return null;
  return (
    <Text variant="small" color="textMuted" numberOfLines={2}>
      {text}
    </Text>
  );
}

function ownerText(s: StockStanding): string | undefined {
  switch (s.kind) {
    case 'noTeam':
    case 'drafting':
      return undefined;
    case 'locked':
      return s.mine ? `On ${s.team.name}` : s.owner ? `On ${s.owner.name}, managed by ${s.owner.manager}` : s.team.key === PUBLIC_TEAM ? 'Not on your team' : 'Not on a team';
    case 'mine':
      return `On ${s.setup.team.name}, ${s.starter ? 'starting' : 'on the bench'}`;
    case 'open':
      return s.setup.leagueId ? `Not on a team in ${s.setup.team.where}` : `Not on ${s.setup.team.name}`;
    case 'owned':
      return `On ${s.owner.name}, managed by ${s.owner.manager}`;
  }
}

/** The one action for the stock, top right of its page: Buy, Sell or Trade. */
export function StockActionButton({ trade }: { trade: StockTrade }) {
  const { standing, symbol, setOpen } = trade;
  switch (standing.kind) {
    case 'noTeam':
      return <Button size="sm" label="Make a team" onPress={() => router.navigate('/')} />;
    case 'drafting':
      return null;
    case 'locked':
      return <Button size="sm" disabled label={standing.mine ? 'Sell' : standing.owner ? 'Trade' : 'Buy'} />;
    case 'mine':
      return <Button size="sm" tone="loss" icon="sell" label="Sell" accessibilityLabel={`Sell ${symbol}`} onPress={() => setOpen('sell')} />;
    case 'open':
      return <Button size="sm" tone="gain" icon="buy" label="Buy" accessibilityLabel={`Buy ${symbol}`} onPress={() => setOpen('buy')} />;
    case 'owned':
      return <Button size="sm" icon="trade" label="Trade" accessibilityLabel={`Trade for ${symbol}`} onPress={() => setOpen('trade')} />;
  }
}

/**
 * Notes under the header: why the stock can't change hands now, the draft, and
 * orders waiting for the week under way. Plus the Buy, Sell and Trade windows.
 */
export function StockTradePanel({ trade }: { trade: StockTrade }) {
  const { standing, symbol } = trade;
  const close = () => trade.setOpen(null);
  return (
    <>
      {standing.kind === 'noTeam' ? (
        <Card tone="sunken">
          <Text variant="small" color="textMuted">
            {`Your public team can hold any S&P 500 stock, ${symbol} included. Leagues draft theirs in December.`}
          </Text>
        </Card>
      ) : null}
      {standing.kind === 'drafting' ? (
        <Card tone="sunken">
          <Text variant="label">{standing.text}</Text>
        </Card>
      ) : null}
      {standing.kind === 'locked' ? (
        <Card tone="sunken">
          <Text variant="small" color="textMuted">
            {standing.reason}
          </Text>
        </Card>
      ) : null}
      {'setup' in standing ? <PendingNotes setup={standing.setup} symbol={symbol} /> : null}
      {standing.kind === 'mine' ? <SellDialog visible={trade.open === 'sell'} setup={standing.setup} symbol={symbol} onClose={close} /> : null}
      {standing.kind === 'open' ? <BuyDialog visible={trade.open === 'buy'} standing={standing} symbol={symbol} onClose={close} /> : null}
      {standing.kind === 'owned' ? <TradeDialog visible={trade.open === 'trade'} standing={standing} symbol={symbol} onClose={close} /> : null}
    </>
  );
}

/** "Week 3", for a league week or a public team's week key. */
function weekName(setup: TeamSetup): string {
  return `Week ${setup.team.key === PUBLIC_TEAM ? fromWeekKey(setup.week).week : setup.week}`;
}

function whenText(setup: TeamSetup): string {
  return setup.pending
    ? `This week's games are under way, so it goes through when they end on Friday and counts from ${weekName(setup)}.`
    : `It counts from ${weekName(setup)}, the next week that hasn't locked.`;
}

/** Makes a buy, sale, swap or computer trade, or places it as an order while a week is played. */
function place(setup: TeamSetup, order: PendingOrder) {
  if (setup.pending && setup.leagueId) {
    actions.queueOrder(setup.leagueId, setup.season, order);
    return;
  }
  const key = setup.team.key;
  if (order.trade) actions.trade(key, setup.season, order.trade, order.starters);
  else if (order.tx && key === PUBLIC_TEAM) actions.swapPublicStock(order.tx, order.starters);
  else if (order.tx) actions.swapStock(key, setup.season, order.tx, order.starters);
  if (!order.hero) return;
  if (key === PUBLIC_TEAM) actions.setPublicHero(setup.week, order.hero);
  else actions.setHero(key, setup.season, setup.week, order.hero);
}

function done(setup: TeamSetup, what: string) {
  toast(setup.pending ? `${what} Goes through Friday at the close.` : `${what} Counts from ${weekName(setup)}.`);
}

function SellDialog({ visible, setup, symbol, onClose }: { visible: boolean; setup: TeamSetup; symbol: string; onClose: () => void }) {
  const starters = sellFromLineup(setup.starters, setup.roster, symbol, starterCaps(setup.rules));
  const sub = setup.starters.includes(symbol) ? starters.find((s) => !setup.starters.includes(s)) : undefined;
  const lineup = setup.starters.includes(symbol)
    ? sub
      ? ` ${sub} comes off the bench to take its starting spot.`
      : ' No bench stock can take its starting spot, so you start one fewer until you buy one.'
    : '';
  const confirm = () => {
    const tx: Transaction = { week: setup.week, drop: symbol, at: Date.now() };
    // A hero sold leaves the first starter as hero, as when none is picked.
    place(setup, { tx, starters });
    done(setup, `Sold ${symbol}.`);
    onClose();
  };
  return (
    <ConfirmDialog
      visible={visible}
      title={`Sell ${symbol}?`}
      message={`${getStock(symbol).name} leaves ${setup.team.name}, which leaves an open spot you can fill by buying a stock.${lineup} ${whenText(setup)}`}
      confirmLabel={`Sell ${symbol}`}
      destructive
      onConfirm={confirm}
      onCancel={onClose}
    />
  );
}

function BuyDialog({
  visible,
  standing,
  symbol,
  onClose,
}: {
  visible: boolean;
  standing: Extract<StockStanding, { kind: 'open' }>;
  symbol: string;
  onClose: () => void;
}) {
  const { setup, free, give, fullSector } = standing;
  const [sell, setSell] = useState<string | null>(null);
  useEffect(() => setSell(null), [visible]);
  const caps = starterCaps(setup.rules);
  const confirm = () => {
    if (free) {
      const tx: Transaction = { week: setup.week, add: symbol, at: Date.now() };
      place(setup, { tx, starters: buyIntoLineup(setup.starters, symbol, setup.rules.starters, caps) });
      done(setup, `Bought ${symbol}.`);
    } else {
      if (!sell) return;
      const starters = swapInLineup(setup.starters, sell, symbol);
      place(setup, { tx: { week: setup.week, drop: sell, add: symbol, at: Date.now() }, starters, hero: setup.hero === sell ? symbol : undefined });
      done(setup, `Bought ${symbol}, sold ${sell}.`);
    }
    onClose();
  };
  const starts = free && buyIntoLineup(setup.starters, symbol, setup.rules.starters, caps).includes(symbol);
  return (
    <Dialog
      visible={visible}
      wide={!free}
      title={`Buy ${symbol} for ${setup.team.name}`}
      onClose={onClose}
      actions={
        <>
          <Button label="Cancel" variant="secondary" onPress={onClose} />
          <Button
            tone="gain"
            disabled={!free && !sell}
            label={free ? `Buy ${symbol}` : sell ? `Buy ${symbol}, sell ${sell}` : 'Pick a stock to sell'}
            onPress={confirm}
          />
        </>
      }
    >
      {free ? (
        <Text color="textMuted">{`${symbol} takes your open roster spot${starts ? ' and starts' : ', on the bench'}. ${whenText(setup)}`}</Text>
      ) : give.length === 0 ? (
        <Text color="textMuted">{`Your roster is full, and no stock on it can make way for ${symbol} within the sector limits.`}</Text>
      ) : (
        <GivePicker
          note={`Your roster is full, so sell one to make room. ${
            fullSector ? `Your ${SECTOR_LABEL[fullSector]} spots are full, so only one of those can make way.` : 'Only stocks that keep your sector limits are listed.'
          } ${whenText(setup)}`}
          options={give}
          setup={setup}
          choice={sell}
          onChoice={setSell}
        />
      )}
    </Dialog>
  );
}

function TradeDialog({
  visible,
  standing,
  symbol,
  onClose,
}: {
  visible: boolean;
  standing: Extract<StockStanding, { kind: 'owned' }>;
  symbol: string;
  onClose: () => void;
}) {
  const { setup, owner, give: options } = standing;
  const { market } = useGameClock();
  const app = useAppState();
  const [give, setGive] = useState<string | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  useEffect(() => {
    setGive(null);
    setAnswer(null);
  }, [visible]);
  const league = setup.leagueId;
  const pending = owner.human && league ? app.online[league]?.offers.find((o) => o.status === 'open' && o.toTeam === owner.id && o.get === symbol && o.season === setup.season) : undefined;

  const offer = async () => {
    if (!give) return;
    // Another manager answers for themselves, in their own app.
    if (owner.human && league) {
      setSending(true);
      const sent = await offerTrade(league, setup.season, setup.week, owner.id, give, symbol);
      setSending(false);
      if (!sent.ok) return setAnswer(sent.error);
      toast(`Offer sent to ${owner.manager}: ${give} for ${symbol}. It counts once they accept.`);
      onClose();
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
    const starters = swapInLineup(setup.starters, give, symbol);
    place(setup, { trade: { week: setup.week, team: owner.id, give, get: symbol, at: Date.now() }, starters, hero: setup.hero === give ? symbol : undefined });
    done(setup, `${owner.manager} took the trade: ${symbol} for ${give}.`);
    onClose();
  };

  return (
    <Dialog
      visible={visible}
      wide
      title={`Trade for ${symbol}`}
      onClose={onClose}
      actions={
        <>
          <Button label="Cancel" variant="secondary" onPress={onClose} />
          <Button
            icon="trade"
            loading={sending}
            disabled={!give}
            label={give ? `Offer ${give} for ${symbol}` : 'Pick a stock to offer'}
            onPress={offer}
          />
        </>
      }
    >
      <Text color="textMuted">{`${owner.name}, managed by ${owner.manager}, owns ${symbol}. Offer one of ${setup.team.name}'s stocks for it.`}</Text>
      {pending ? (
        <Card tone="sunken" padding="md">
          <Text variant="small">{`You offered ${pending.give} for ${symbol}. ${owner.manager} hasn't answered yet.`}</Text>
        </Card>
      ) : null}
      {answer ? (
        <Card tone="sunken" padding="md">
          <Text variant="small">{answer}</Text>
        </Card>
      ) : null}
      {options.length === 0 ? (
        <Text color="textMuted">{`No stock of yours could go to ${owner.manager} for ${symbol} within both teams' sector limits.`}</Text>
      ) : (
        <GivePicker
          note={`Only trades that keep both teams within their sector limits are listed. ${owner.human ? 'It goes through once they accept.' : whenText(setup)}`}
          options={options}
          setup={setup}
          choice={give}
          onChoice={(s) => {
            setAnswer(null);
            setGive(s);
          }}
        />
      )}
    </Dialog>
  );
}

/** Orders for this stock waiting for the week under way, each with a way to take it back. */
function PendingNotes({ setup, symbol }: { setup: TeamSetup; symbol: string }) {
  if (!setup.leagueId) return null;
  const mine = setup.orders
    .map((o, i) => ({ o, i }))
    .filter(({ o }) => (o.trade ? [o.trade.give, o.trade.get] : [o.tx?.drop, o.tx?.add]).includes(symbol));
  if (!mine.length) return null;
  const league = setup.leagueId;
  return (
    <Card tone="sunken" gap="sm">
      {mine.map(({ o, i }) => (
        <Row key={i} gap="md" justify="between">
          <Text variant="small" shrink>
            {`${orderText(o)} Goes through when this week's games end on Friday.`}
          </Text>
          <Button size="sm" variant="quiet" label="Undo" onPress={() => actions.cancelOrder(league, setup.season, i)} />
        </Row>
      ))}
    </Card>
  );
}

function orderText(o: PendingOrder): string {
  if (o.trade) return `Trade agreed: ${o.trade.give} for ${o.trade.get}.`;
  const { drop, add } = o.tx ?? {};
  if (drop && add) return `Ordered: buy ${add}, sell ${drop}.`;
  return add ? `Ordered: buy ${add}.` : `Ordered: sell ${drop}.`;
}

function GivePicker({
  note,
  options,
  setup,
  choice,
  onChoice,
}: {
  note: string;
  options: string[];
  setup: TeamSetup;
  choice: string | null;
  onChoice: (s: string | null) => void;
}) {
  return (
    <Stack gap="sm">
      <Text variant="small" color="textMuted">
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
