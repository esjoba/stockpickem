/**
 * App state: what the manager has done (draft picks, lineups, queue) and the
 * clock setting. Everything else (rosters, scores, standings) is derived.
 * Saved to the device with AsyncStorage.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import type { Pick } from '@/domain/draft';
import { DEFAULT_NOTIFICATIONS, type NotificationPrefs, type Profile } from '@/auth/types';
import type { League, LeagueEdits } from '@/game/league';
import type { ScoringSettings } from '@/domain/points';
import { recordTransaction, type Trade, type Transaction } from '@/domain/roster';

export type ClockMode = 'live' | 'demo';
/** Light or dark, or whatever the device is set to. */
export type Appearance = 'system' | 'light' | 'dark';

export interface SeasonSave {
  /** Picks of a draft played in the app. Absent for seasons drafted before. */
  picks?: Pick[];
  draftStartedAt?: number;
  lastPickAt?: number;
  /** The user's lineup from a week on: week number to starters. */
  lineups: Record<string, string[]>;
  /** The user's hero from a week on: week number to symbol. */
  heroes?: Record<string, string>;
  /** Stocks the user wants next, in order. */
  queue: string[];
  autopick: boolean;
  /** Adds and drops after the draft, by week number. */
  transactions?: Transaction[];
  /** Trades the user made with other teams. The user's side is also in `transactions`. */
  trades?: Trade[];
}

/**
 * The user's public team: any stocks within the sector caps, on the public
 * leaderboard against everyone who plays. It carries on from season to season,
 * so its weeks are week keys (season * 100 + week).
 */
export interface PublicTeamSave {
  name: string;
  /** The first week it plays. */
  startWeek: number;
  start: string[];
  lineups: Record<string, string[]>;
  /** The hero from a week key on. */
  heroes?: Record<string, string>;
  transactions: Transaction[];
}

export interface AppState {
  hydrated: boolean;
  clock: ClockMode;
  seasons: Record<string, SeasonSave>;
  publicTeam?: PublicTeamSave;
  /** The team the Team tab shows: 'public' or a league id. */
  activeTeam?: string;
  /** Scoring a league admin has changed, by league id. */
  leagueScoring: Record<string, ScoringSettings>;
  /** Everything else a league admin has changed, by league id. */
  leagueEdits: Record<string, LeagueEdits>;
  /** The user's own team name in a league, where they renamed it, by league id. */
  teamNames: Record<string, string>;
  /** The signed-in player, if any. */
  profile?: Profile;
  /** Leagues the player belongs to. */
  leagues: string[];
  /** Leagues the player created on this device. */
  createdLeagues: League[];
  /** Whether the first-run tour is done. */
  onboarded: boolean;
  appearance: Appearance;
  /** Which emails the player wants. */
  notifications: NotificationPrefs;
  /** Where the demo team's clock stands, in ms. Set while the demo team exists. */
  demoAt?: number;
}

const STORAGE_KEY = 'stockpickem:v1';

let state: AppState = { hydrated: false, clock: 'live', seasons: {}, leagueScoring: {}, leagueEdits: {}, teamNames: {}, leagues: [], createdLeagues: [], onboarded: false, appearance: 'system', notifications: DEFAULT_NOTIFICATIONS };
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
    state = { hydrated: true, clock: saved.clock ?? 'live', seasons: saved.seasons ?? {}, publicTeam: saved.publicTeam,
      activeTeam: saved.activeTeam,
      leagueScoring: saved.leagueScoring ?? {},
      leagueEdits: saved.leagueEdits ?? {},
      teamNames: saved.teamNames ?? {},
      profile: saved.profile,
      leagues: saved.leagues ?? [],
      createdLeagues: saved.createdLeagues ?? [],
      onboarded: saved.onboarded ?? false,
      appearance: saved.appearance ?? 'system',
      notifications: { ...DEFAULT_NOTIFICATIONS, ...saved.notifications },
      demoAt: saved.demoAt,
    };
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
  setHero(leagueId: string, season: number, week: number, symbol: string) {
    updateSeason(leagueId, season, (s) => ({ ...s, heroes: { ...s.heroes, [String(week)]: symbol } }));
  },
  toggleQueue(leagueId: string, season: number, symbol: string) {
    updateSeason(leagueId, season, (s) => ({
      ...s,
      queue: s.queue.includes(symbol) ? s.queue.filter((q) => q !== symbol) : [...s.queue, symbol],
    }));
  },
  /** Swaps a stock from `tx.week` on and starts the new stock where the old one started. */
  swapStock(leagueId: string, season: number, tx: Transaction, starters: string[]) {
    updateSeason(leagueId, season, (s) => ({
      ...s,
      transactions: recordTransaction(s.transactions ?? [], tx),
      lineups: { ...s.lineups, [String(tx.week)]: starters },
    }));
  },
  /** A trade both sides agreed: the user's side swaps like any add and drop. */
  trade(leagueId: string, season: number, trade: Trade, starters: string[]) {
    updateSeason(leagueId, season, (s) => ({
      ...s,
      trades: [...(s.trades ?? []), trade],
      transactions: recordTransaction(s.transactions ?? [], { week: trade.week, drop: trade.give, add: trade.get, at: trade.at }),
      lineups: { ...s.lineups, [String(trade.week)]: starters },
    }));
  },
  createPublicTeam(team: PublicTeamSave) {
    update((s) => ({ ...s, publicTeam: team }));
  },
  setPublicLineup(week: number, starters: string[]) {
    update((s) => (s.publicTeam ? { ...s, publicTeam: { ...s.publicTeam, lineups: { ...s.publicTeam.lineups, [String(week)]: starters } } } : s));
  },
  setPublicHero(week: number, symbol: string) {
    update((s) => (s.publicTeam ? { ...s, publicTeam: { ...s.publicTeam, heroes: { ...s.publicTeam.heroes, [String(week)]: symbol } } } : s));
  },
  swapPublicStock(tx: Transaction, starters: string[]) {
    update((s) =>
      s.publicTeam
        ? {
            ...s,
            publicTeam: {
              ...s.publicTeam,
              transactions: recordTransaction(s.publicTeam.transactions, tx),
              lineups: { ...s.publicTeam.lineups, [String(tx.week)]: starters },
            },
          }
        : s,
    );
  },
  setAutopick(leagueId: string, season: number, autopick: boolean) {
    updateSeason(leagueId, season, (s) => ({ ...s, autopick }));
  },
  signedIn(profile: Profile) {
    update((s) => ({ ...s, profile }));
  },
  /** Signing out leaves this device's game data for the next sign-in. */
  signedOut() {
    update((s) => ({ ...s, profile: undefined }));
  },
  /** Saves a league the player made, puts them in it and picks their team there. */
  createLeague(league: League) {
    update((s) => ({ ...s, createdLeagues: [...s.createdLeagues, league], leagues: [...s.leagues, league.id], activeTeam: league.id }));
  },
  /** Joins a league and picks the player's team there. */
  joinLeague(leagueId: string) {
    update((s) => ({ ...s, leagues: s.leagues.includes(leagueId) ? s.leagues : [...s.leagues, leagueId], activeTeam: leagueId }));
  },
  /** Adds the demo team, picks it and sets its clock. */
  addDemoTeam(leagueId: string, at: number) {
    update((s) => ({ ...s, leagues: s.leagues.includes(leagueId) ? s.leagues : [...s.leagues, leagueId], activeTeam: leagueId, demoAt: at }));
  },
  removeDemoTeam(leagueId: string) {
    update((s) => ({
      ...s,
      leagues: s.leagues.filter((l) => l !== leagueId),
      activeTeam: s.activeTeam === leagueId ? undefined : s.activeTeam,
      demoAt: undefined,
      seasons: Object.fromEntries(Object.entries(s.seasons).filter(([k]) => !k.startsWith(`${leagueId}:`))),
    }));
  },
  setDemoAt(at: number) {
    update((s) => ({ ...s, demoAt: at }));
  },
  /** Back to draft day with nothing picked, so the demo can be shown again. */
  restartDemo(leagueId: string, at: number) {
    update((s) => ({
      ...s,
      demoAt: at,
      seasons: Object.fromEntries(Object.entries(s.seasons).filter(([k]) => !k.startsWith(`${leagueId}:`))),
    }));
  },
  setAppearance(appearance: Appearance) {
    update((s) => ({ ...s, appearance }));
  },
  setNotifications(patch: Partial<NotificationPrefs>) {
    update((s) => ({ ...s, notifications: { ...s.notifications, ...patch } }));
  },
  setOnboarded(onboarded: boolean) {
    update((s) => ({ ...s, onboarded }));
  },
  setActiveTeam(team: string) {
    update((s) => ({ ...s, activeTeam: team }));
  },
  setLeagueScoring(leagueId: string, scoring: ScoringSettings | undefined) {
    update((s) => {
      const next = { ...s.leagueScoring };
      if (scoring) next[leagueId] = scoring;
      else delete next[leagueId];
      return { ...s, leagueScoring: next };
    });
  },
  /** Merges an admin's change into the league's edits. */
  editLeague(leagueId: string, patch: LeagueEdits) {
    update((s) => ({ ...s, leagueEdits: { ...s.leagueEdits, [leagueId]: { ...s.leagueEdits[leagueId], ...patch } } }));
  },
  /** Renames the user's team in a league. */
  renameLeagueTeam(leagueId: string, name: string) {
    update((s) => ({ ...s, teamNames: { ...s.teamNames, [leagueId]: name.trim() } }));
  },
  renamePublicTeam(name: string) {
    update((s) => (s.publicTeam ? { ...s, publicTeam: { ...s.publicTeam, name: name.trim() } } : s));
  },
  resetPublicTeam() {
    update((s) => ({ ...s, publicTeam: undefined }));
  },
  resetLeague(leagueId: string) {
    update((s) => ({
      ...s,
      seasons: Object.fromEntries(Object.entries(s.seasons).filter(([k]) => !k.startsWith(`${leagueId}:`))),
    }));
  },
};
