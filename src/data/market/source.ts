/**
 * Which prices the app is using, and loading them.
 *
 * At start the app asks for the real price files. Until they arrive, or if
 * they cannot be reached, it uses simulated prices and says so on screen.
 */
import { useSyncExternalStore } from 'react';

import type { DateStr } from '@/domain/time';

import type { PriceManifest, PriceYearFile } from './priceFile';
import { RemoteMarket, fetchManifest, fetchShares, fetchYear } from './remote';

export type PriceStatus =
  | { kind: 'loading' }
  | { kind: 'ready'; manifest: PriceManifest; loadedYears: number[]; loadingAll: boolean }
  | { kind: 'failed'; error: string };

let status: PriceStatus = { kind: 'loading' };
let files: PriceYearFile[] = [];
let shares: Record<string, number> = {};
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
  full = new RemoteMarket(files, manifest.asOf, manifest.updatedAt, shares);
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
    [files, shares] = await Promise.all([Promise.all(recent.map(fetchYear)), fetchShares()]);
    rebuild(manifest);
    set({ kind: 'ready', manifest, loadedYears: recent, loadingAll: false });
    if (wantAll) loadAllYears();
  } catch (e) {
    set({ kind: 'failed', error: e instanceof Error ? e.message : String(e) });
  }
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
  return full && status.kind === 'ready' ? full.clip(asOf, `${status.manifest.updatedAt}:${status.loadedYears.length}`) : undefined;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function usePriceStatus(): PriceStatus {
  return useSyncExternalStore(subscribe, () => status, () => status);
}
