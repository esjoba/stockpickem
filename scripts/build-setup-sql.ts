/**
 * Writes supabase/setup.sql: every migration in order, as one script to paste
 * into the Supabase SQL editor. The migrations are written to run again safely.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(__dirname, '..', 'supabase', 'migrations');
const files = readdirSync(dir)
  .filter((f) => f.endsWith('.sql'))
  .sort();
const parts = [
  '-- Ticker League database setup: every file in supabase/migrations, in order.',
  '-- Paste all of it into the Supabase SQL editor and run it. Safe to run again.',
  '-- Built by `npm run db:setup`; edit the migrations, not this file.',
  ...files.map((f) => `\n-- ===== ${f} =====\n${readFileSync(join(dir, f), 'utf8').trimEnd()}`),
];
writeFileSync(join(__dirname, '..', 'supabase', 'setup.sql'), parts.join('\n') + '\n');
console.log(`supabase/setup.sql: ${files.length} migrations`);
