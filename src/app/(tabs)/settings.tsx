import { Button, Card, KeyValue, Screen, Segmented, Stack, Text, shortDateYear } from '@/design';
import { DEMO_NOW, useGameClock } from '@/game/clock';
import { DEMO_LEAGUE } from '@/game/league';
import { actions, type ClockMode } from '@/state/store';

export default function SettingsScreen() {
  const { mode, market } = useGameClock();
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
              {`Each team drafts ${s.rosterSize} S&P 500 stocks in a snake draft in December, with at most ${s.sectorCap} from any one sector.`}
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
          <KeyValue label="Prices" value={market.source === 'simulated' ? 'Simulated' : 'Alpaca'} />
          <KeyValue label="Latest close" value={shortDateYear(market.asOf)} />
          <Text variant="caption" color="textMuted">
            Simulated prices follow the real index's yearly path but are not real quotes. Real prices from Alpaca come next.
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
