/** Number and date formatting, shared so every screen writes numbers the same way. */

export function pct(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '–';
  const v = value * 100;
  const rounded = Number(v.toFixed(digits));
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '';
  return `${sign}${Math.abs(rounded).toFixed(digits)}%`;
}

/** Fantasy points with one decimal and a sign: "+12.4". */
export function pts(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '–';
  const rounded = Number(value.toFixed(digits));
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '';
  return `${sign}${Math.abs(rounded).toFixed(digits)}`;
}

/** A size of gap, such as a lead, without a sign. */
export function pctGap(value: number, digits = 2): string {
  return `${(Math.abs(value) * 100).toFixed(digits)}%`;
}

export function price(value: number | null | undefined): string {
  if (value === null || value === undefined) return '–';
  return `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** A company's market value: "$3.85T", "$412B", "$18.2B". */
export function marketValue(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value) || value <= 0) return '–';
  const units: Array<[number, string]> = [
    [1e12, 'T'],
    [1e9, 'B'],
    [1e6, 'M'],
  ];
  for (const [size, unit] of units) {
    if (value >= size) {
      const v = value / size;
      return `$${v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : 2)}${unit}`;
    }
  }
  return `$${Math.round(value).toLocaleString('en-US')}`;
}

export function share(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "12 Jun" from a YYYY-MM-DD string. */
export function shortDate(d: string): string {
  return `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
}

export function shortDateYear(d: string): string {
  return `${shortDate(d)} ${d.slice(0, 4)}`;
}

/** "Sun 3 Jan, 19:00" in the device's own time zone. */
export function localMoment(at: Date): string {
  const hh = String(at.getHours()).padStart(2, '0');
  const mm = String(at.getMinutes()).padStart(2, '0');
  return `${DAYS[at.getDay()]} ${at.getDate()} ${MONTHS[at.getMonth()]}, ${hh}:${mm}`;
}

/** "2d 4h", "3h 12m", "45s": time left until a moment. */
export function countdown(ms: number): string {
  if (ms <= 0) return '0s';
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s % 60}s`;
  return `${s}s`;
}

export function record(w: number, l: number, t: number): string {
  return t > 0 ? `${w}-${l}-${t}` : `${w}-${l}`;
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

/** The weekday of a date, such as "Wed". */
export function weekday(d: string, long = false): string {
  return new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: long ? 'long' : 'short', timeZone: 'UTC' });
}
