import { ScrollView, View } from 'react-native';

import { Avatar, Stack, Text, colors, layout, radius, sectorPalette, space } from '@/design';
import { getStock } from '@/data/universe';
import { teamById, type League } from '@/game/league';
import type { DraftState } from '@/game/season';

/** The classic board: teams across, rounds down, each pick on its sector colour. */
export function DraftBoard({ league, draft }: { league: League; draft: DraftState }) {
  const teams = draft.order;
  const rounds = league.settings.rosterSize;
  const byOverall = new Map(draft.picks.map((p) => [p.overall, p]));
  const current = draft.status === 'live' ? draft.picks.length + 1 : -1;
  const cell = layout.boardCell;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ paddingBottom: space.lg }}>
      <Stack gap="xs">
        <View style={{ flexDirection: 'row', gap: space.xs }}>
          {teams.map((id) => {
            const t = teamById(league, id);
            return (
              <View key={id} style={{ width: cell.width, alignItems: 'center', gap: space.xxs, paddingVertical: space.xs }}>
                <Avatar initials={t.initials} color={t.color} size="sm" ring={t.isUser} />
                <Text variant="caption" numberOfLines={1} weight={t.isUser ? 'heavy' : 'medium'}>
                  {t.name}
                </Text>
              </View>
            );
          })}
        </View>
        {Array.from({ length: rounds }, (_, r) => (
          <View key={r} style={{ flexDirection: 'row', gap: space.xs }}>
            {teams.map((_, c) => {
              // Snake: even rounds run left to right, odd rounds right to left.
              const slot = r % 2 === 0 ? c : teams.length - 1 - c;
              const overall = r * teams.length + slot + 1;
              const pick = byOverall.get(overall);
              const stock = pick ? getStock(pick.symbol) : undefined;
              const tone = stock ? sectorPalette[stock.sector] : undefined;
              const isCurrent = overall === current;
              return (
                <View
                  key={c}
                  style={{
                    width: cell.width,
                    height: cell.height,
                    borderRadius: radius.md,
                    padding: space.xs,
                    backgroundColor: tone ? tone.bg : colors.surface,
                    borderWidth: isCurrent ? layout.borderStrong : layout.border,
                    borderColor: isCurrent ? colors.accent : tone ? tone.bg : colors.line,
                    justifyContent: 'space-between',
                  }}
                >
                  <Text variant="micro" tint={tone?.fg} color="textFaint">
                    {`${r + 1}.${String(slot + 1).padStart(2, '0')}`}
                  </Text>
                  {pick && stock ? (
                    <Stack>
                      <Text variant="label" tint={tone?.fg}>
                        {pick.symbol}
                      </Text>
                      <Text variant="caption" numberOfLines={1} tint={tone?.fg}>
                        {stock.name}
                      </Text>
                    </Stack>
                  ) : isCurrent ? (
                    <Text variant="caption" color="accentText" weight="bold">
                      On the clock
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        ))}
      </Stack>
    </ScrollView>
  );
}
