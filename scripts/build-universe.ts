/// <reference types="node" />
/**
 * Builds src/data/universe.json: the S&P 500 constituents with their GICS sector.
 *
 * Source: the public datasets/s-and-p-500-companies list on GitHub, which tracks
 * the index membership. Run with `npm run data:universe`.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SOURCE =
  'https://raw.githubusercontent.com/datasets/s-and-p-500-companies/main/data/constituents.csv';

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.some((f) => f.length > 0)) rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

async function main() {
  const res = await fetch(SOURCE);
  if (!res.ok) throw new Error(`Download failed: ${res.status}`);
  const [header, ...rows] = parseCsv(await res.text());
  const col = (name: string) => {
    const i = header.indexOf(name);
    if (i < 0) throw new Error(`Missing column ${name}`);
    return i;
  };
  const c = {
    symbol: col('Symbol'),
    name: col('Security'),
    sector: col('GICS Sector'),
    sub: col('GICS Sub-Industry'),
    hq: col('Headquarters Location'),
    added: col('Date added'),
    founded: col('Founded'),
  };
  const stocks = rows
    .map((r) => ({
      symbol: r[c.symbol].trim(),
      name: r[c.name].trim(),
      sector: r[c.sector].trim(),
      subIndustry: r[c.sub].trim(),
      headquarters: r[c.hq].trim(),
      addedToIndex: r[c.added].trim(),
      founded: r[c.founded].trim().slice(0, 4),
    }))
    .sort((a, b) => a.symbol.localeCompare(b.symbol));
  const out = join(__dirname, '..', 'src', 'data', 'universe.json');
  writeFileSync(out, JSON.stringify(stocks, null, 0).replace(/},{/g, '},\n{') + '\n');
  console.log(`Wrote ${stocks.length} stocks to ${out}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
