/**
 * App state: what the manager has done (draft picks, lineups, queue) and the
 * clock setting. Everything else (rosters, scores, standings) is derived.
 * Saved to the device with AsyncStorage.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import type { Pick } from '@/domain/draft';

export type ClockMode = 'live' | 'demo';

export interface SeasonSave {
  /** Picks of a draft played in the app. Absent for seasons drafted before. */
  picks?: Pick[];
  draftStartedAt?: number;
  lastPickAt?: number;
  /** The user's lineup from a week on: week number to starters. */
  lineups: Record<string, string[]>;
  /** Stocks the user wants next, in order. */
  queue: string[];
  autopick: boolean;
}

export interface AppState {
  hydrated: boolean;
  clock: ClockMode;
  seasons: Record<string, SeasonSave>;
}

const STORAGE_KEY = 'stockpickem:v1';

let state: AppState = { hydrated: false, clock: 'live', seasons: {} };
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function emit() {
  for (const l of listeners) l();
}

function persist() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const { hydrated: _h, ...rest } = state;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(rest)).catch(() => {});
  }, 300);
}

function update(fn: (s: AppState) => AppState) {
  state = fn(state);
  emit();
  persist();
}

export async function hydrate() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const saved = raw ? (JSON.parse(raw) as Partial<AppState>) : {};
    state = { hydrated: true, clock: saved.clock ?? 'live', seasons: saved.seasons ?? {} };
  } catch {
    state = { ...state, hydrated: true };
  }
  emit();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function getState(): AppState {
  return state;
}

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getState, getState);
}

export function seasonKey(leagueId: string, season: number): string {
  return `${leagueId}:${season}`;
}

export const EMPTY_SEASON: SeasonSave = { lineups: {}, queue: [], autopick: false };

export function getSeason(s: AppState, leagueId: string, season: number): SeasonSave {
  return s.seasons[seasonKey(leagueId, season)] ?? EMPTY_SEASON;
}

function updateSeason(leagueId: string, season: number, fn: (s: SeasonSave) => SeasonSave) {
  update((s) => {
    const key = seasonKey(leagueId, season);
    return { ...s, seasons: { ...s.seasons, [key]: fn(s.seasons[key] ?? EMPTY_SEASON) } };
  });
}

export const actions = {
  setClock(clock: ClockMode) {
    update((s) => ({ ...s, clock }));
  },
  startDraft(leagueId: string, season: number, now: number) {
    updateSeason(leagueId, season, (s) => ({ ...s, picks: [], draftStartedAt: now, lastPickAt: now }));
  },
  addPick(leagueId: string, season: number, pick: Pick, now: number) {
    updateSeason(leagueId, season, (s) => {
      const picks = s.picks ?? [];
      if (picks.length + 1 !== pick.overall) return s;
      return { ...s, picks: [...picks, pick], lastPickAt: now, queue: s.queue.filter((q) => q !== pick.symbol) };
    });
  },
  setLineup(leagueId: string, season: number, week: number, starters: string[]) {
    updateSeason(leagueId, season, (s) => ({ ...s, lineups: { ...s.lineups, [String(week)]: starters } }));
  },
  toggleQueue(leagueId: string, season: number, symbol: string) {
    updateSeason(leagueId, season, (s) => ({
      ...s,
      queue: s.queue.includes(symbol) ? s.queue.filter((q) => q !== symbol) : [...s.queue, symbol],
    }));
  },
  setAutopick(leagueId: string, season: number, autopick: boolean) {
    updateSeason(leagueId, season, (s) => ({ ...s, autopick }));
  },
  resetLeague(leagueId: string) {
    update((s) => ({
      ...s,
      seasons: Object.fromEntries(Object.entries(s.seasons).filter(([k]) => !k.startsWith(`${leagueId}:`))),
    }));
  },
};
