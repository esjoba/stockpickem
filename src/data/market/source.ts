/**
 * Which prices the app is using, and loading them.
 *
 * At start the app asks for the real price files. Until they arrive, or if
 * they cannot be reached, it uses simulated prices and says so on screen.
 */
import { useSyncExternalStore } from 'react';

import type { DateStr } from '@/domain/time';

import type { PriceManifest, PriceYearFile, TodayFile } from './priceFile';
import { RemoteMarket, fetchManifest, fetchShares, fetchToday, fetchYear } from './remote';

/** How often an open app looks for newer prices: the intraday job writes every 15 minutes. */
export const PRICE_REFRESH_MS = 5 * 60_000;

export type PriceStatus =
  | { kind: 'loading' }
  | { kind: 'ready'; manifest: PriceManifest; loadedYears: number[]; loadingAll: boolean }
  | { kind: 'failed'; error: string };

let status: PriceStatus = { kind: 'loading' };
let files: PriceYearFile[] = [];
let shares: Record<string, number> = {};
let today: TodayFile | undefined;
let full: RemoteMarket | undefined;
/** A screen asked for every year before the first load finished. */
let wantAll = false;
const listeners = new Set<() => void>();

function set(next: PriceStatus) {
  status = next;
  for (const l of listeners) l();
}

function rebuild(manifest: PriceManifest) {
  files.sort((a, b) => a.year - b.year);
  const live = today && today.day > manifest.asOf ? today : undefined;
  const version = live ? `${manifest.updatedAt}+${live.updatedAt}` : manifest.updatedAt;
  full = new RemoteMarket(files, live ? live.day : manifest.asOf, version, shares, live);
}

/** The version the screens key their caches on: it changes whenever any price does. */
function versionOf(manifest: PriceManifest): string {
  return today && today.day > manifest.asOf ? `${manifest.updatedAt}+${today.updatedAt}` : manifest.updatedAt;
}

/** Starts loading the most recent years. Safe to call more than once. */
let started = false;
export async function loadPrices(): Promise<void> {
  if (started) return;
  started = true;
  try {
    const manifest = await fetchManifest();
    // This year and last for the game, plus the year before so last year's
    // return can start from its prior close.
    const recent = manifest.years.slice(-3);
    [files, shares, today] = await Promise.all([Promise.all(recent.map(fetchYear)), fetchShares(), fetchToday()]);
    rebuild(manifest);
    set({ kind: 'ready', manifest, loadedYears: recent, loadingAll: false });
    if (wantAll) loadAllYears();
    setInterval(() => {
      refresh().catch(() => {});
    }, PRICE_REFRESH_MS);
  } catch (e) {
    set({ kind: 'failed', error: e instanceof Error ? e.message : String(e) });
  }
}

/**
 * Picks up newer prices while the app stays open: today's so far every few
 * minutes, and the latest year file once the nightly job has added a day.
 */
async function refresh(): Promise<void> {
  if (status.kind !== 'ready' || status.loadingAll) return;
  const before = status;
  const [manifest, nextToday] = await Promise.all([fetchManifest(), fetchToday()]);
  if (status !== before) return;
  const oldVersion = versionOf(before.manifest);
  today = nextToday;
  if (manifest.updatedAt !== before.manifest.updatedAt) {
    const changed = manifest.years.filter((y) => y >= Number(before.manifest.asOf.slice(0, 4)));
    const fresh = await Promise.all(changed.map(fetchYear));
    files = [...files.filter((f) => !changed.includes(f.year)), ...fresh];
    const loadedYears = [...new Set([...before.loadedYears, ...changed])].sort((a, b) => a - b);
    rebuild(manifest);
    set({ kind: 'ready', manifest, loadedYears, loadingAll: false });
    return;
  }
  if (versionOf(manifest) === oldVersion) return;
  rebuild(before.manifest);
  set({ ...before });
}

/** Loads every year, for a stock's full season history. */
export async function loadAllYears(): Promise<void> {
  wantAll = true;
  if (status.kind !== 'ready' || status.loadingAll) return;
  const { manifest, loadedYears } = status;
  const missing = manifest.years.filter((y) => !loadedYears.includes(y));
  if (missing.length === 0) return;
  set({ ...status, loadingAll: true });
  try {
    files = [...files, ...(await Promise.all(missing.map(fetchYear)))];
    rebuild(manifest);
    set({ kind: 'ready', manifest, loadedYears: manifest.years, loadingAll: false });
  } catch {
    set({ kind: 'ready', manifest, loadedYears, loadingAll: false });
  }
}

/** Real prices as seen on `asOf`, or undefined while they are not loaded. */
export function remoteMarketAt(asOf: DateStr): RemoteMarket | undefined {
  return full && status.kind === 'ready' ? full.clip(asOf, `${versionOf(status.manifest)}:${status.loadedYears.length}`) : undefined;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function usePriceStatus(): PriceStatus {
  return useSyncExternalStore(subscribe, () => status, () => status);
}
