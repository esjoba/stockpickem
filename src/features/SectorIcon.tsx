import { Icon, Row, Text, type IconName } from '@/design';
import type { Sector } from '@/data/universe';

/** Each sector has an icon, the way fantasy apps show a position. */
export const SECTOR_ICON: Record<Sector, IconName> = {
  'Information Technology': 'chip',
  'Health Care': 'medical',
  Financials: 'bank',
  'Consumer Discretionary': 'bag',
  'Communication Services': 'message',
  Industrials: 'factory',
  'Consumer Staples': 'cart',
  Energy: 'flame',
  Utilities: 'bulb',
  'Real Estate': 'building',
  Materials: 'flask',
};

/** Short names that fit beside the icon. */
export const SECTOR_LABEL: Record<Sector, string> = {
  'Information Technology': 'Tech',
  'Health Care': 'Health care',
  Financials: 'Financials',
  'Consumer Discretionary': 'Consumer',
  'Communication Services': 'Communication',
  Industrials: 'Industrials',
  'Consumer Staples': 'Staples',
  Energy: 'Energy',
  Utilities: 'Utilities',
  'Real Estate': 'Real estate',
  Materials: 'Materials',
};

/** A sector's icon, with its short name when there is room. */
export function SectorIcon({ sector, label }: { sector: Sector; label?: boolean }) {
  return (
    <Row gap="xxs" accessible accessibilityLabel={sector}>
      <Icon name={SECTOR_ICON[sector]} size="sm" color="textMuted" />
      {label ? (
        <Text variant="caption" color="textMuted" numberOfLines={1}>
          {SECTOR_LABEL[sector]}
        </Text>
      ) : null}
    </Row>
  );
}
