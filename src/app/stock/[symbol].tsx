import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView } from 'react-native';

import {
  Badge,
  BarStrip,
  Card,
  Delta,
  Divider,
  GradeBadge,
  KeyValue,
  LineChart,
  Row,
  Screen,
  Segmented,
  Stack,
  Text,
  TickerBadge,
  TopBar,
  layout,
  price,
  sectorPalette,
  shortDate,
  shortDateYear,
} from '@/design';
import { findStock, SECTOR_SHORT } from '@/data/universe';
import type { DailyBar } from '@/data/market/types';
import { FACTORS } from '@/domain/grades';
import { seasonHistory, weeklyReturns } from '@/domain/stats';
import { addDays } from '@/domain/time';
import { loadAllYears } from '@/data/market/source';
import { useGameClock } from '@/game/clock';
import { getLeague, teamById } from '@/game/league';
import { universeGrades } from '@/game/research';
import { ownersAt, rosterWeek } from '@/game/season';
import { useLeague } from '@/game/useLeague';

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

export default function StockScreen() {
  const { symbol, league: leagueId } = useLocalSearchParams<{ symbol: string; league?: string }>();
  const stock = findStock(String(symbol).toUpperCase());
  const back = () => (router.canGoBack() ? router.back() : router.replace('/stocks'));
  if (!stock) {
    return (
      <Screen header={<TopBar title="Stock" onBack={back} />}>
        <Text>{`No S&P 500 stock has the ticker ${symbol}.`}</Text>
      </Screen>
    );
  }
  return <StockDetail symbol={stock.symbol} leagueId={leagueId} onBack={back} />;
}

function StockDetail({ symbol, leagueId, onBack }: { symbol: string; leagueId?: string; onBack: () => void }) {
  const { market } = useGameClock();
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
  const grades = useMemo(() => universeGrades(market).get(symbol), [market, symbol]);
  const latestYear = Number(market.asOf.slice(0, 4));
  const gameLog = useMemo(() => weeklyReturns(series, latestYear), [series, latestYear]);

  if (!last) {
    return (
      <Screen header={<TopBar title={stock.name} onBack={onBack} />}>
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
    <Screen header={<TopBar title={stock.name} onBack={onBack} right={market.source === 'simulated' ? <Badge label="SIMULATED" tone="highlight" /> : undefined} />}>
      <Stack gap="xl">
        <Stack gap="md">
          <Row gap="md">
            <TickerBadge symbol={symbol} sector={stock.sector} />
            <Stack shrink gap="xxs">
              <Text variant="title">{symbol}</Text>
              <Text variant="small" color="textMuted" numberOfLines={1}>
                {stock.name}
              </Text>
            </Stack>
          </Row>
          <Row gap="xs" wrap>
            <Badge label={stock.sector.toUpperCase()} tint={sectorPalette[stock.sector]} size="md" />
            <Badge label={stock.subIndustry} size="md" />
          </Row>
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

        {leagueId ? <Ownership leagueId={leagueId} symbol={symbol} /> : null}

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
              Graded against every S&P 500 stock. A high grade is not a forecast.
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
                <HistoryRow head cells={['Season', 'Return', 'S&P 500', 'Avg week', 'Best week', 'Worst week', 'Beat S&P']} />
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
          </Card>
          <Text variant="caption" color="textMuted">
            Return is the calendar year. Weekly numbers use the game's weeks, Monday open to Friday close.
          </Text>
        </Stack>

        <Stack gap="xs">
          <Text variant="heading">Profile</Text>
          <Card gap="none">
            <KeyValue label="Sector" value={`${stock.sector} (${SECTOR_SHORT[stock.sector]})`} />
            <KeyValue label="Industry" value={stock.subIndustry} />
            <KeyValue label="Headquarters" value={stock.headquarters} />
            {stock.founded ? <KeyValue label="Founded" value={stock.founded} /> : null}
            {stock.addedToIndex ? <KeyValue label="In the S&P 500 since" value={shortDateYear(stock.addedToIndex)} /> : null}
          </Card>
        </Stack>
      </Stack>
    </Screen>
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
      : `Still available in the ${view.openDraft?.season} draft.`;
  return (
    <Card tone="sunken">
      <Text variant="label">{text}</Text>
    </Card>
  );
}
