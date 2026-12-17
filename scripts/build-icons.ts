/**
 * Builds src/design/iconSet.ts from the Ticker League icon SVGs in
 * assets/icons. Run `npm run icons` after the designer delivers new files.
 * Each element becomes one path; solid fills and faded strokes are kept.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** File name (without number and extension) to the name screens use. */
const NAMES: Record<string, string> = {
  team: 'team',
  'match-vs': 'versus',
  league: 'league',
  ranking: 'ranking',
  stocks: 'stocks',
  settings: 'settings',
  'team-switcher': 'switch',
  'hero-star-outline': 'star',
  bench: 'bench',
  'move-swap-stock': 'swap',
  'drag-grip': 'grip',
  'lineup-locked': 'lock',
  'sector-over-limit': 'alert',
  buy: 'buy',
  sell: 'sell',
  'suggest-trade': 'trade',
  draft: 'draft',
  insights: 'insights',
  playoffs: 'playoffs',
  invite: 'invite',
  admin: 'admin',
  calendar: 'calendar',
  'high-frequency-trader': 'awardTrader',
  'big-earner': 'awardEarner',
  'hindsight-capital': 'awardBench',
  'season-award': 'awardBroke',
  info: 'info',
  notifications: 'bell',
  replay: 'replay',
  live: 'live',
  'sign-out': 'signOut',
  edit: 'edit',
};

const root = join(__dirname, '..');
const dir = join(root, 'assets/icons');

function files(d: string): string[] {
  return readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : f.endsWith('.svg') ? [join(d, f)] : []));
}

const attrs = (s: string) => Object.fromEntries([...s.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
const n = (v: string | undefined) => Number(v ?? 0);

function toPath(tag: string, a: Record<string, string>): string {
  if (tag === 'path') return a.d;
  if (tag === 'line') return `M${a.x1} ${a.y1}L${a.x2} ${a.y2}`;
  if (tag === 'circle') {
    const [cx, cy, r] = [n(a.cx), n(a.cy), n(a.r)];
    return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
  }
  if (tag === 'rect') {
    const [x, y, w, h] = [n(a.x), n(a.y), n(a.width), n(a.height)];
    const r = Math.min(n(a.rx), w / 2, h / 2);
    const k = (v: number) => +v.toFixed(3);
    return `M${k(x + r)} ${y}h${k(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${k(h - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${r}h${k(-(w - 2 * r))}a${r} ${r} 0 0 1 ${-r} ${-r}v${k(-(h - 2 * r))}a${r} ${r} 0 0 1 ${r} ${-r}z`;
  }
  throw new Error(`Unsupported element <${tag}>`);
}

const out: string[] = [];
for (const file of files(dir).sort()) {
  const slug = file.split('/').pop()!.replace(/^\d+-/, '').replace(/\.svg$/, '');
  const name = NAMES[slug];
  if (!name) continue; // The gold star is the outline star drawn filled.
  const svg = readFileSync(file, 'utf8');
  const parts = [...svg.matchAll(/<(path|line|circle|rect)\b([^>]*)\/>/g)].map(([, tag, raw]) => {
    const a = attrs(raw);
    const solid = a.fill === 'currentColor' && a.stroke === 'none';
    const faint = a['stroke-opacity'] ? Number(a['stroke-opacity']) : undefined;
    return `{ d: '${toPath(tag, a)}'${solid ? ', solid: true' : ''}${faint !== undefined ? `, opacity: ${faint}` : ''} }`;
  });
  out.push(`  /** ${slug} */\n  ${name}: [${parts.join(', ')}],`);
}

writeFileSync(
  join(root, 'src/design/iconSet.ts'),
  `// Built by scripts/build-icons.ts from assets/icons. Do not edit by hand.\n\nexport interface IconPart {\n  d: string;\n  /** A filled dot rather than a stroke. */\n  solid?: boolean;\n  /** A fainter stroke, such as the ring round the live dot. */\n  opacity?: number;\n}\n\nexport const TICKER_ICONS = {\n${out.join('\n')}\n} as const satisfies Record<string, readonly IconPart[]>;\n`,
);
console.log(`Wrote ${out.length} icons.`);
