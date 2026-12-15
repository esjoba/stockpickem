import { Button, Card, KeyValue, Screen, Segmented, Stack, Text, shortDateYear } from '@/design';
import { usePriceStatus } from '@/data/market/source';
import { DEMO_NOW, useGameClock } from '@/game/clock';
import { DEMO_LEAGUE } from '@/game/league';
import { actions, type ClockMode } from '@/state/store';

export default function SettingsScreen() {
  const { mode, market } = useGameClock();
  const prices = usePriceStatus();
  const s = DEMO_LEAGUE.settings;
  return (
    <Screen>
      <Stack gap="xl">
        <Text variant="display">Settings</Text>

        <Card>
          <Text variant="heading">Clock</Text>
          <Text variant="small" color="textMuted">
            {`Live follows today's date. The demo clock stops on ${shortDateYear(DEMO_NOW.toISOString().slice(0, 10))}, a Wednesday evening mid-season, so you can try a live matchup while the real season is off.`}
          </Text>
          <Segmented<ClockMode>
            block
            options={[
              { value: 'live', label: 'Live' },
              { value: 'demo', label: 'Mid-season demo' },
            ]}
            value={mode}
            onChange={actions.setClock}
            accessibilityLabel="Clock"
          />
        </Card>

        <Card>
          <Text variant="heading">How it works</Text>
          <Stack gap="sm">
            <Text variant="small">
              {`Each team drafts ${s.rosterSize} S&P 500 stocks in a snake draft in December, with room for each sector sized by its share of the index. Big sectors like technology get 3 spots, small ones like utilities get 1.`}
            </Text>
            <Text variant="small">
              {`Every week you start ${s.starters} and bench ${s.rosterSize - s.starters}. Lineups lock when the Tokyo market opens on Monday, which is Sunday evening in Europe and the Americas.`}
            </Text>
            <Text variant="small">
              A stock scores its return from Monday's open to Friday's close in New York. Your score is the average of your starters, so each counts the same. The higher score wins the matchup.
            </Text>
            <Text variant="small">
              {`The season runs from the first Monday of January to the end of November. The top ${s.playoffTeams} teams meet in a playoff over its last two weeks.`}
            </Text>
          </Stack>
        </Card>

        <Card>
          <Text variant="heading">Data</Text>
          <KeyValue label="Prices" value={market.source === 'simulated' ? 'Simulated' : 'Alpaca, adjusted for splits and spin-offs'} />
          <KeyValue label="Latest close" value={shortDateYear(market.asOf)} />
          {prices.kind === 'ready' ? (
            <KeyValue label="Years loaded" value={`${prices.loadedYears[0]} to ${prices.loadedYears[prices.loadedYears.length - 1]}`} />
          ) : null}
          <Text variant="caption" color="textMuted">
            {prices.kind === 'loading'
              ? 'Loading real prices. Simulated ones show until they arrive.'
              : prices.kind === 'failed'
                ? `Real prices could not be loaded, so these are simulated. ${prices.error}`
                : 'Real daily prices, updated after every New York close. Returns are price returns, without dividends.'}
          </Text>
        </Card>

        <Card>
          <Text variant="heading">Reset</Text>
          <Text variant="small" color="textMuted">
            Clears your draft picks, lineups and queue in the demo league.
          </Text>
          <Button variant="secondary" label="Reset league" onPress={() => actions.resetLeague(DEMO_LEAGUE.id)} />
        </Card>
      </Stack>
    </Screen>
  );
}
