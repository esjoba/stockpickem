import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView } from 'react-native';

import {
  Badge,
  BarStrip,
  Card,
  Delta,
  Divider,
  GradeBadge,
  InfoButton,
  InfoNote,
  LineChart,
  Row,
  Screen,
  Segmented,
  SidePanel,
  Stack,
  Text,
  TickerBadge,
  TopBar,
  layout,
  useSidePanel,
  marketValue,
  price,
  shortDate,
  shortDateYear,
} from '@/design';
import { findStock } from '@/data/universe';
import type { DailyBar } from '@/data/market/types';
import { seasonLabel } from '@/domain/calendar';
import { FACTORS } from '@/domain/grades';
import { seasonHistory, weeklyReturns } from '@/domain/stats';
import { addDays } from '@/domain/time';
import { loadAllYears } from '@/data/market/source';
import { useGameClock } from '@/game/clock';
import { getLeague, teamById } from '@/game/league';
import { universeGrades } from '@/game/research';
import { ownersAt, rosterWeek } from '@/game/season';
import { useLeague } from '@/game/useLeague';
import { useAppState } from '@/state/store';
import { StockActionButton, StockOwnerLine, StockTradePanel, useStockTrade } from '@/features/stock/StockActions';

type Range = '1M' | '6M' | 'YTD' | '1Y' | '5Y';

function rangeStart(range: Range, asOf: string): string {
  switch (range) {
    case '1M':
      return addDays(asOf, -30);
    case '6M':
      return addDays(asOf, -182);
    case 'YTD':
      return `${asOf.slice(0, 4)}-01-01`;
    case '1Y':
      return addDays(asOf, -365);
    case '5Y':
      return addDays(asOf, -365 * 5 - 1);
  }
}

function StockScreen({ panel }: { panel: boolean }) {
  const { symbol, league: leagueId } = useLocalSearchParams<{ symbol: string; league?: string }>();
  const stock = findStock(String(symbol).toUpperCase());
  const back = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/stocks')), []);
  const page = stock ? (
    <StockDetail symbol={stock.symbol} leagueId={leagueId} onBack={back} panel={panel} />
  ) : (
    <Screen header={<TopBar title="Stock" onBack={back} />}>
      <Text>{`No S&P 500 stock has the ticker ${symbol}.`}</Text>
    </Screen>
  );
  if (!panel) return page;
  // Beside the page it came from on a wide window, over it on a phone.
  return (
    <SidePanel onClose={back} accessibilityLabel={stock ? `${stock.name} details` : 'Stock'}>
      {page}
    </SidePanel>
  );
}

function StockDetail({ symbol, leagueId, onBack, panel }: { symbol: string; leagueId?: string; onBack: () => void; panel: boolean }) {
  const { market } = useGameClock();
  const app = useAppState();
  const side = useSidePanel() && panel;
  const stock = findStock(symbol)!;
  const [range, setRange] = useState<Range>('1Y');
  const [scrub, setScrub] = useState<number | null>(null);

  // The full season history needs every year, not just the two the game uses.
  useEffect(() => {
    loadAllYears();
  }, []);

  const series = market.series(symbol);
  const bench = market.benchmark();
  const { bars, benchValues } = useMemo(() => {
    const from = rangeStart(range, market.asOf);
    const b: DailyBar[] = series.bars.filter((x) => x.d >= from);
    const startBench = bench.bars[bench.index.get(b[0]?.d ?? '') ?? 0]?.c ?? 1;
    const startStock = b[0]?.c ?? 1;
    // The index, rescaled to start at the stock's price, so the lines compare directly.
    const bv = b.map((x) => ((bench.bars[bench.index.get(x.d) ?? 0]?.c ?? startBench) / startBench) * startStock);
    return { bars: b, benchValues: bv };
  }, [range, series, bench, market.asOf]);

  const last = series.bars[series.bars.length - 1];
  const prev = series.bars[series.bars.length - 2];
  const shown = scrub !== null ? bars[scrub] : last;
  const periodRet = bars.length > 1 ? shown.c / bars[0].c - 1 : null;
  const benchRet = bars.length > 1 ? benchValues[scrub ?? benchValues.length - 1] / benchValues[0] - 1 : null;

  const history = useMemo(() => seasonHistory(market, symbol), [market, symbol]);
  const shares = market.shares(symbol);
  const marketCap = shares && last ? shares * last.c : null;
  const [beatInfo, setBeatInfo] = useState(false);
  const grades = useMemo(() => universeGrades(market).get(symbol), [market, symbol]);
  const latestYear = Number(market.asOf.slice(0, 4));
  const gameLog = useMemo(() => weeklyReturns(series, latestYear), [series, latestYear]);
  // A league the user doesn't play in only says who owns the stock there.
  const visiting = !!leagueId && !app.leagues.includes(leagueId);
  const trade = useStockTrade(symbol, visiting ? undefined : leagueId);

  if (!last) {
    return (
      <Screen header={<TopBar title={stock.name} onBack={onBack} close={side} />}>
        <Card>
          <Text variant="heading">{`No prices for ${symbol} yet`}</Text>
          <Text variant="small" color="textMuted">
            It may be new to the S&P 500 or to the data. Prices appear after the next nightly update.
          </Text>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen header={<TopBar title={stock.name} onBack={onBack} close={side} right={market.source === 'simulated' ? <Badge label="SIMULATED" tone="neutral" /> : undefined} />}>
      <Stack gap="xl">
        <Stack gap="md">
          <Row gap="md">
            <TickerBadge symbol={symbol} />
            <Stack flex shrink gap="xxs">
              <Text variant="title">{symbol}</Text>
              <Text variant="small" color="textMuted" numberOfLines={1}>
                {stock.name}
              </Text>
              {visiting ? <Ownership leagueId={leagueId} symbol={symbol} /> : <StockOwnerLine trade={trade} />}
            </Stack>
            {visiting ? null : <StockActionButton trade={trade} />}
          </Row>
          <Row gap="xs" wrap>
            <Badge label={stock.sector.toUpperCase()} size="md" />
            <Badge label={stock.subIndustry} size="md" />
          </Row>
          <Row gap="xl" wrap align="start">
            {marketCap ? <Fact label="Market cap" value={marketValue(marketCap)} /> : null}
            <Fact label="Headquarters" value={stock.headquarters} />
            {stock.founded ? <Fact label="Founded" value={stock.founded} /> : null}
            {stock.addedToIndex ? <Fact label="In the S&P 500" value={timeInIndex(stock.addedToIndex, market.asOf)} /> : null}
          </Row>
          {visiting ? null : <StockTradePanel trade={trade} />}
        </Stack>

        <Stack gap="xs">
          <Row gap="md" align="baseline">
            <Text variant="hero" tabular>
              {price(shown?.c)}
            </Text>
            {scrub === null ? <Delta value={last && prev ? last.c / prev.c - 1 : null} variant="heading" /> : <Delta value={periodRet} variant="heading" />}
          </Row>
          <Text variant="caption" color="textMuted">
            {scrub === null ? `Close on ${shortDateYear(last.d)}. Day change.` : `Close on ${shortDateYear(shown.d)}. Change since ${shortDate(bars[0].d)}.`}
          </Text>
        </Stack>

        <Stack gap="md">
          <LineChart values={bars.map((b) => b.c)} compare={benchValues} onScrub={setScrub} />
          <Segmented<Range>
            block
            options={(['1M', '6M', 'YTD', '1Y', '5Y'] as const).map((r) => ({ value: r, label: r }))}
            value={range}
            onChange={(r) => {
              setScrub(null);
              setRange(r);
            }}
            accessibilityLabel="Chart range"
          />
          <Row justify="between">
            <Stack gap="xxs">
              <Delta value={periodRet} variant="heading" />
              <Text variant="caption" color="textMuted">
                {symbol}
              </Text>
            </Stack>
            <Stack gap="xxs" align="end">
              <Delta value={benchRet} variant="heading" />
              <Text variant="caption" color="textMuted">
                S&P 500, dashed
              </Text>
            </Stack>
          </Row>
        </Stack>


        {grades ? (
          <Stack gap="xs">
            <Text variant="heading">Pick'em grades</Text>
            <Card padding="md" gap="none">
              {FACTORS.map((f, i) => (
                <Stack key={f.key}>
                  {i > 0 ? <Divider /> : null}
                  <Row gap="md" paddingY="sm">
                    <Stack flex shrink gap="xxs">
                      <Text variant="label">{f.label}</Text>
                      <Text variant="caption" color="textMuted">
                        {f.explain}
                      </Text>
                    </Stack>
                    <GradeBadge grade={grades[f.key]} />
                  </Row>
                </Stack>
              ))}
            </Card>
            <Text variant="caption" color="textMuted">
              Sector edge is graded within the stock's sector, the rest against every S&P 500 stock. A high grade is not a forecast.
            </Text>
          </Stack>
        ) : null}

        {gameLog.length > 0 ? (
          <Stack gap="xs">
            <Text variant="heading">{`${latestYear} weekly log`}</Text>
            <Card>
              <BarStrip values={gameLog.map((w) => w.ret)} />
              <Row justify="between">
                <Text variant="caption" color="textMuted">
                  Week 1
                </Text>
                <Text variant="caption" color="textMuted">
                  {`Week ${gameLog[gameLog.length - 1].week}`}
                </Text>
              </Row>
            </Card>
          </Stack>
        ) : null}

        <Stack gap="xs">
          <Text variant="heading">Season history</Text>
          <Card padding="md" gap="none">
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <Stack>
                <HistoryRow
                  head
                  cells={[
                    'Season',
                    'Return',
                    'S&P 500',
                    'Avg week',
                    'Best week',
                    'Worst week',
                    <Row key="beat" gap="xxs" justify="end">
                      <Text variant="caption" color="textFaint">
                        Beat S&P
                      </Text>
                      <InfoButton open={beatInfo} onOpenChange={setBeatInfo} accessibilityLabel="About Beat S&P" />
                    </Row>,
                  ]}
                />
                {history.map((h) => (
                  <Stack key={h.year}>
                    <Divider />
                    <HistoryRow
                      cells={[
                        h.partial ? `${h.year} so far` : String(h.year),
                        <Delta key="r" value={h.ret} digits={1} align="right" />,
                        <Delta key="b" value={h.benchRet} digits={1} align="right" />,
                        <Delta key="a" value={h.avgWeek} align="right" />,
                        <Delta key="best" value={h.bestWeek} digits={1} align="right" />,
                        <Delta key="worst" value={h.worstWeek} digits={1} align="right" />,
                        `${h.weeksBeatIndex} of ${h.weeks}`,
                      ]}
                    />
                  </Stack>
                ))}
              </Stack>
            </ScrollView>
            {beatInfo ? (
              <InfoNote>
                {`Beat S&P counts the game weeks in which ${symbol} returned more than the S&P 500 did that same week, out of the weeks in the season.${
                  history[0] ? ` ${history[0].weeksBeatIndex} of ${history[0].weeks} means it beat the index in ${history[0].weeksBeatIndex} weeks.` : ''
                }`}
              </InfoNote>
            ) : null}
          </Card>
          <Text variant="caption" color="textMuted">
            Return is the calendar year. Weekly numbers use the game's weeks, Monday open to Friday close.
          </Text>
        </Stack>
      </Stack>
    </Screen>
  );
}

/** How long a stock has been in the index: "44 years", or "8 months" for a newcomer. */
function timeInIndex(added: string, asOf: string): string {
  const months = (Number(asOf.slice(0, 4)) - Number(added.slice(0, 4))) * 12 + Number(asOf.slice(5, 7)) - Number(added.slice(5, 7)) - (asOf.slice(8) < added.slice(8) ? 1 : 0);
  if (months < 1) return `Since ${shortDateYear(added)}`;
  if (months < 12) return `${months} ${months === 1 ? 'month' : 'months'}, since ${added.slice(0, 4)}`;
  const years = Math.floor(months / 12);
  return `${years} ${years === 1 ? 'year' : 'years'}, since ${added.slice(0, 4)}`;
}

/** A small fact in the company header: label above, value below. */
function Fact({ label, value }: { label: string; value: string }) {
  return (
    <Stack gap="xxs" shrink>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
      <Text variant="small" weight="bold">
        {value}
      </Text>
    </Stack>
  );
}

function HistoryRow({ cells, head }: { cells: Array<React.ReactNode>; head?: boolean }) {
  return (
    <Row paddingY="sm" gap="md">
      {cells.map((c, i) => (
        <Stack key={i} width={i === 0 ? layout.wideNumberColumn : layout.numberColumn} align={i === 0 ? 'start' : 'end'}>
          {typeof c === 'string' ? (
            <Text variant={head ? 'caption' : 'label'} color={head ? 'textFaint' : 'text'} align={i === 0 ? 'left' : 'right'} tabular>
              {c}
            </Text>
          ) : (
            c
          )}
        </Stack>
      ))}
    </Row>
  );
}

function Ownership({ leagueId, symbol }: { leagueId: string; symbol: string }) {
  const view = useLeague(leagueId);
  const league = getLeague(leagueId);
  if (!view || !league) return null;
  const ctx = view.openDraft && view.openDraft.status !== 'complete' ? null : view.ctx;
  let owner: string | undefined;
  if (ctx) owner = ownersAt(ctx, rosterWeek(ctx, view.phase)).get(symbol);
  const draftPick = view.openDraft?.picks.find((p) => p.symbol === symbol);
  const text = ctx
    ? owner
      ? `On ${teamById(league, owner).name} in ${league.name}.`
      : `Not on a team in ${league.name}.`
    : draftPick
      ? `Drafted by ${teamById(league, draftPick.teamId).name} with pick ${draftPick.overall}.`
      : `Still available in the ${seasonLabel(view.openDraft?.season ?? view.ctx.season)} draft.`;
  return (
    <Text variant="small" color="textMuted" numberOfLines={2}>
      {text}
    </Text>
  );
}

/**
 * A stock's page. `panel` opens it as a side panel over the page it came from,
 * on its own transparent route; otherwise it is a full page under the nav bar.
 * The tab bar keeps the full page mounted, so it starts fresh for each symbol.
 */
export function StockPage({ panel = false }: { panel?: boolean }) {
  const p = useLocalSearchParams<{ symbol?: string }>();
  return <StockScreen key={p.symbol ?? ''} panel={panel} />;
}
