import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button, Card, Dialog, Divider, Icon, Row, Stack, Text, toast } from '@/design';
import { getStock } from '@/data/universe';
import { starterCaps } from '@/domain/lineup';
import { benchSubs, buyIntoLineup, fromWeekKey, sellFromLineup, stockList, swapInLineup, tradeStocks, type Transaction } from '@/domain/roster';
import { PUBLIC_TEAM } from '@/game/myTeams';
import { actions, type PendingOrder } from '@/state/store';
import { StockRow } from '@/features/StockRow';
import { SECTOR_LABEL } from '@/features/SectorIcon';

import { useStockStanding, type StockStanding, type TeamSetup } from './useStockStanding';

export type { TeamSetup };

type Open = 'buy' | 'sell' | null;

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
    case 'owned': {
      const { setup, owner } = standing;
      return (
        <Button
          size="sm"
          icon="trade"
          label="Trade"
          accessibilityLabel={`Trade for ${symbol}`}
          onPress={() => router.push(`/trade?league=${setup.leagueId}&with=${owner.id}&get=${symbol}`)}
        />
      );
    }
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
export function place(setup: TeamSetup, order: PendingOrder) {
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
  const subs = benchSubs(setup.starters, setup.roster, symbol, starterCaps(setup.rules));
  const [sub, setSub] = useState<string | null>(null);
  useEffect(() => setSub(null), [visible]);
  const starter = setup.starters.includes(symbol);
  const confirm = () => {
    const tx: Transaction = { week: setup.week, drop: symbol, at: Date.now() };
    const starters = sellFromLineup(setup.starters, symbol, sub ?? undefined);
    // A hero sold hands the star to the stock that takes its spot; otherwise the first starter has it, as when none is picked.
    place(setup, { tx, starters, hero: setup.hero === symbol && sub ? sub : undefined });
    done(setup, sub ? `Sold ${symbol}. ${sub} starts in its place.` : `Sold ${symbol}.`);
    onClose();
  };
  return (
    <Dialog
      visible={visible}
      wide={starter && subs.length > 0}
      title={`Sell ${symbol}?`}
      onClose={onClose}
      actions={
        <>
          <Button label="Cancel" variant="secondary" onPress={onClose} />
          <Button label={sub ? `Sell ${symbol}, start ${sub}` : `Sell ${symbol}`} danger onPress={confirm} />
        </>
      }
    >
      <Text color="textMuted">{`${getStock(symbol).name} leaves ${setup.team.name}, which leaves an open roster spot you can fill by buying a stock. ${whenText(setup)}`}</Text>
      {starter ? (
        subs.length ? (
          <GivePicker
            note="It starts this week, so its starting spot opens too. Tick a bench stock to start in its place, or leave it empty and sell."
            options={subs}
            setup={setup}
            choice={sub}
            onChoice={setSub}
          />
        ) : (
          <Text variant="small" color="textMuted">
            It starts, and no bench stock can take its starting spot, so you start one fewer until you buy one.
          </Text>
        )
      ) : null}
    </Dialog>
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

/** Orders for this stock waiting for the week under way, each with a way to take it back. */
function PendingNotes({ setup, symbol }: { setup: TeamSetup; symbol: string }) {
  if (!setup.leagueId) return null;
  const mine = setup.orders
    .map((o, i) => ({ o, i }))
    .filter(({ o }) => (o.trade ? [...tradeStocks(o.trade.give), ...tradeStocks(o.trade.get)] : [o.tx?.drop, o.tx?.add]).includes(symbol));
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
  if (o.trade) return `Trade agreed: ${stockList(o.trade.give)} for ${stockList(o.trade.get)}.`;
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
