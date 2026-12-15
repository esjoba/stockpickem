import { ScrollView } from 'react-native';

import { Chip, Stack, TextField, sectorPalette, space } from '@/design';
import { SECTORS, SECTOR_SHORT, getStock, type Sector } from '@/data/universe';

export interface StockFilter {
  query: string;
  sector: Sector | null;
}

export const EMPTY_FILTER: StockFilter = { query: '', sector: null };

export function matchesFilter(symbol: string, f: StockFilter): boolean {
  const s = getStock(symbol);
  if (f.sector && s.sector !== f.sector) return false;
  const q = f.query.trim().toLowerCase();
  if (!q) return true;
  return s.symbol.toLowerCase().startsWith(q) || s.name.toLowerCase().includes(q);
}

/** Search and sector chips above a stock list. */
export function StockFilters({ value, onChange }: { value: StockFilter; onChange: (f: StockFilter) => void }) {
  return (
    <Stack gap="sm">
      <TextField
        search
        value={value.query}
        onChangeText={(query) => onChange({ ...value, query })}
        placeholder="Search ticker or company"
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.xs }}>
        <Chip label="All" selected={value.sector === null} onPress={() => onChange({ ...value, sector: null })} />
        {SECTORS.map((s) => (
          <Chip
            key={s}
            label={SECTOR_SHORT[s]}
            tint={sectorPalette[s]}
            selected={value.sector === s}
            onPress={() => onChange({ ...value, sector: value.sector === s ? null : s })}
          />
        ))}
      </ScrollView>
    </Stack>
  );
}
