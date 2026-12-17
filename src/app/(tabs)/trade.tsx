import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useWindowDimensions } from 'react-native';

import { Button, Card, Checkbox, Divider, Points, Row, Screen, Stack, Text, TopBar, layout, toast } from '@/design';
import { starterCaps } from '@/domain/lineup';
import { checkTrade, joinStocks, lineupAfterTrade, stockList, tradeStocks } from '@/domain/roster';
import { teamById, userTeam } from '@/game/league';
import { draftBoard } from '@/game/rankings';
import { editableWeek, heroOf, rosterFor, startersFor } from '@/game/season';
import { computerAnswer } from '@/game/trades';
import { useLeague } from '@/game/useLeague';
import { offerTrade } from '@/online/sync';
import { useAppState } from '@/state/store';
import { StockRow } from '@/features/StockRow';
import { place, type TeamSetup } from '@/features/stock/StockActions';

/**
 * A trade with another team in a league: tick any of your stocks to give and
 * any of theirs to get. Opened from a stock's page with that stock ticked.
 */
function TradeScreen() {
  const p = useLocalSearchParams<{ league?: string; with?: string; get?: string }>();
  const leagueId = p.league ?? '';
  const view = useLeague(leagueId);
  const app = useAppState();
  const { width } = useWindowDimensions();
  const [give, setGive] = useState<string[]>([]);
  const [get, setGet] = useState<string[]>(() => tradeStocks(p.get ?? ''));
  const [answer, setAnswer] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/stocks'));

  const sides = useMemo(() => {
    if (!view || !p.with) return undefined;
    // While a December week is played, the trade is an order against the season once it ends.
    const { ctx, phase } = view.orders ?? view;
    const week = editableWeek(ctx, phase);
    if (week === undefined) return undefined;
    const me = userTeam(view.league);
    const other = teamById(view.league, p.with);
    const team = { key: view.league.id, name: me.name, initials: me.initials, color: me.color, where: view.league.name, leagueId: view.league.id };
    const setup: TeamSetup = {
      team,
      week,
      season: ctx.season,
      roster: rosterFor(ctx, me.id, week),
      starters: startersFor(ctx, me.id, week),
      hero: heroOf(ctx, me.id, week),
      rules: view.league.settings,
      scoring: view.league.settings.scoring,
      leagueId: view.league.id,
      pending: !!view.orders,
      orders: [],
    };
    return { setup, me, other, theirs: rosterFor(ctx, other.id, week), theirStarters: startersFor(ctx, other.id, week) };
  }, [view, p.with]);

  const board = useMemo(
    () => (view && sides ? new Map(draftBoard(view.market, sides.setup.season, sides.setup.scoring).map((r) => [r.symbol, r.avgPoints])) : new Map<string, number>()),
    [view, sides],
  );

  if (!view || !sides) {
    return (
      <Screen header={<TopBar title="Trade" onBack={back} />}>
        <Text color="textMuted">Trades open again once the next draft is done.</Text>
      </Screen>
    );
  }
  const { setup, other, theirs, theirStarters } = sides;
  const check = checkTrade(give, get, setup.roster, theirs, setup.rules);
  const sum = (list: string[]) => list.reduce((n, s) => n + (board.get(s) ?? 0), 0);
  const pendingOffer =
    other.human && app.online[leagueId]?.offers.find((o) => o.status === 'open' && o.toTeam === other.id && o.season === setup.season);
  const toggle = (list: string[], set: (l: string[]) => void, s: string) => {
    setAnswer(null);
    set(list.includes(s) ? list.filter((x) => x !== s) : [...list, s]);
  };

  const offer = async () => {
    if (!check.ok) return;
    if (other.human) {
      setSending(true);
      const sent = await offerTrade(leagueId, setup.season, setup.week, other.id, joinStocks(give), joinStocks(get));
      setSending(false);
      if (!sent.ok) return setAnswer(sent.error);
      toast(`Offer sent to ${other.manager}. It counts once they accept.`);
      back();
      return;
    }
    const reply = computerAnswer(view.market, setup.season, setup.scoring, give, get);
    if (!reply.accept) {
      setAnswer(
        `${other.manager} said no. ${stockList(get)} scored ${reply.asked.toFixed(1)} points a week last season, ${stockList(give)} ${reply.offered.toFixed(1)}. Offer stocks that scored at least as much together.`,
      );
      return;
    }
    const starters = lineupAfterTrade(setup.starters, give, get, setup.rules.starters, starterCaps(setup.rules));
    place(setup, { trade: { week: setup.week, team: other.id, give: joinStocks(give), get: joinStocks(get), at: Date.now() }, starters });
    toast(
      setup.pending
        ? `${other.manager} took the trade. It goes through Friday at the close.`
        : `${other.manager} took the trade: ${stockList(get)} for ${stockList(give)}. Counts from Week ${setup.week}.`,
    );
    back();
  };

  const wide = width >= layout.splitBreakpoint;
  const mineCol = (
    <Side
      title={`${setup.team.name} gives`}
      roster={setup.roster}
      starters={setup.starters}
      picked={give}
      board={board}
      narrow={!wide}
      onToggle={(s) => toggle(give, setGive, s)}
    />
  );
  const theirCol = (
    <Side
      title={`${other.name} gives`}
      subtitle={`Managed by ${other.manager}`}
      roster={theirs}
      starters={theirStarters}
      picked={get}
      board={board}
      narrow={!wide}
      onToggle={(s) => toggle(get, setGet, s)}
    />
  );
  const summary = !give.length || !get.length ? 'Tick the stocks to swap on both sides.' : check.ok ? `You give ${stockList(give)} and get ${stockList(get)}.` : `${check.reason}.`;

  return (
    <Screen
      wide
      header={<TopBar title={`Trade with ${other.name}`} onBack={back} />}
      footer={
        <Stack gap="sm">
          <Row justify="between" gap="md">
            <Text variant="small" color={check.ok || !give.length || !get.length ? 'textMuted' : 'loss'} shrink>
              {summary}
            </Text>
            <Text variant="small" color="textMuted" tabular>
              {`${sum(give).toFixed(1)} for ${sum(get).toFixed(1)} pts/wk`}
            </Text>
          </Row>
          <Button
            block
            icon="trade"
            loading={sending}
            disabled={!check.ok}
            label={other.human ? `Offer to ${other.manager}` : 'Offer trade'}
            onPress={offer}
          />
        </Stack>
      }
    >
      <Stack gap="lg">
        <Text color="textMuted">
          {`Both teams must stay within ${setup.rules.rosterSize} stocks and their sector limits. ${
            other.human
              ? `${other.manager} answers in their own app.`
              : `${other.manager} accepts when what you offer scored at least as many points a week last season as what you ask for.`
          } ${setup.pending ? "This week's games are under way, so an agreed trade goes through when they end on Friday." : `It counts from Week ${setup.week}.`}`}
        </Text>
        {pendingOffer ? (
          <Card tone="sunken" padding="md">
            <Text variant="small">{`You offered ${stockList(pendingOffer.give)} for ${stockList(pendingOffer.get)}. ${other.manager} hasn't answered yet.`}</Text>
          </Card>
        ) : null}
        {answer ? (
          <Card tone="sunken" padding="md">
            <Text variant="small">{answer}</Text>
          </Card>
        ) : null}
        {wide ? (
          <Row gap="lg" align="start">
            <Stack flex>{mineCol}</Stack>
            <Stack flex>{theirCol}</Stack>
          </Row>
        ) : (
          <Stack gap="lg">
            {theirCol}
            {mineCol}
          </Stack>
        )}
      </Stack>
    </Screen>
  );
}

function Side({
  title,
  subtitle,
  roster,
  starters,
  picked,
  board,
  narrow,
  onToggle,
}: {
  title: string;
  subtitle?: string;
  roster: string[];
  starters: string[];
  picked: string[];
  board: Map<string, number>;
  /** On a phone "Starter" takes the sector's line, as there is no room beside the name. */
  narrow: boolean;
  onToggle: (s: string) => void;
}) {
  return (
    <Card gap="sm">
      <Row justify="between" align="end">
        <Stack shrink gap="xxs">
          <Text variant="heading">{title}</Text>
          {subtitle ? (
            <Text variant="caption" color="textMuted">
              {subtitle}
            </Text>
          ) : null}
        </Stack>
        <Text variant="caption" color="textFaint">
          Pts/wk last season
        </Text>
      </Row>
      <Stack>
        {roster.map((s, i) => (
          <Stack key={s}>
            {i > 0 ? <Divider /> : null}
            <StockRow
              symbol={s}
              onPress={() => onToggle(s)}
              leading={<Checkbox checked={picked.includes(s)} />}
              detail={narrow && starters.includes(s) ? 'Starter' : undefined}
              right={
                <Row gap="md">
                  {!narrow && starters.includes(s) ? (
                    <Text variant="caption" color="textMuted">
                      Starter
                    </Text>
                  ) : null}
                  <Stack width={layout.numberColumn} align="end">
                    <Points value={board.get(s)} />
                  </Stack>
                </Row>
              }
            />
          </Stack>
        ))}
      </Stack>
    </Card>
  );
}

/** The tab bar keeps this screen mounted, so it starts fresh for each trade. */
export default function TradeScreenKeyed() {
  const p = useLocalSearchParams<{ league?: string; with?: string; get?: string }>();
  return <TradeScreen key={`${p.league}:${p.with}:${p.get}`} />;
}

