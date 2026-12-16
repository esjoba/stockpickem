/**
 * Company logos by ticker, loaded when shown. The default source serves a
 * transparent PNG per symbol with no key; set EXPO_PUBLIC_LOGO_URL to another
 * template with {symbol} in it to use a different one. A logo that fails to
 * load shows the ticker's initials instead.
 */
const TEMPLATE = process.env.EXPO_PUBLIC_LOGO_URL ?? 'https://financialmodelingprep.com/image-stock/{symbol}.png';

export function logoUrl(symbol: string): string | undefined {
  if (!TEMPLATE) return undefined;
  // Class shares use a dash at most sources: BRK.B is BRK-B.
  return TEMPLATE.replace('{symbol}', encodeURIComponent(symbol.replace('.', '-')));
}

/** One or two letters for a company with no logo. */
export function logoInitials(symbol: string): string {
  return symbol.replace(/[^A-Z]/g, '').slice(0, 2);
}
