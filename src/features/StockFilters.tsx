import { Chip, Segmented, Stack, TextField } from '@/design';
import { SECTORS, getStock, type Sector } from '@/data/universe';

import { SECTOR_ICON } from './SectorIcon';

export interface StockFilter {
  query: string;
  sector: Sector | null;
}

export const EMPTY_FILTER: StockFilter = { query: '', sector: null };

type View = 'all' | 'sector';

export function matchesFilter(symbol: string, f: StockFilter): boolean {
  const s = getStock(symbol);
  if (f.sector && s.sector !== f.sector) return false;
  const q = f.query.trim().toLowerCase();
  if (!q) return true;
  return s.symbol.toLowerCase().startsWith(q) || s.name.toLowerCase().includes(q);
}

/** Search, then every stock or one sector, picked by its full name. */
export function StockFilters({ value, onChange }: { value: StockFilter; onChange: (f: StockFilter) => void }) {
  return (
    <Stack gap="sm">
      <TextField
        search
        value={value.query}
        onChangeText={(query) => onChange({ ...value, query })}
        placeholder="Search ticker or company"
      />
      <Segmented<View>
        options={[
          { value: 'all', label: 'View all' },
          { value: 'sector', label: 'View sector' },
        ]}
        value={value.sector ? 'sector' : 'all'}
        onChange={(v) => onChange({ ...value, sector: v === 'all' ? null : (value.sector ?? SECTORS[0]) })}
        accessibilityLabel="Stocks to show"
      />
      {value.sector ? (
        <Stack direction="row" gap="xs" wrap accessibilityLabel="Sector">
          {SECTORS.map((s) => (
            <Chip key={s} label={s} icon={SECTOR_ICON[s]} selected={value.sector === s} onPress={() => onChange({ ...value, sector: s })} />
          ))}
        </Stack>
      ) : null}
    </Stack>
  );
}
