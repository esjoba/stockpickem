/**
 * App state: what the manager has done (draft picks, lineups, queue) and the
 * clock setting. Everything else (rosters, scores, standings) is derived.
 * Saved to the device with AsyncStorage. Leagues played online also live in
 * `online`, which src/online keeps in step with Supabase.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import type { Pick } from '@/domain/draft';
import { DEFAULT_NOTIFICATIONS, type NotificationPrefs, type Profile } from '@/auth/types';
import type { League, LeagueEdits } from '@/game/league';
import type { ScoringSettings } from '@/domain/points';
import { recordTransaction, tradeMoves, tradeStocks, type Trade, type Transaction } from '@/domain/roster';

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
  /** In a league played online: the seasons of the other managers' teams, by team id. */
  others?: Record<string, SeasonSave>;
  /**
   * Buys, sales and trades placed while a December week is being played. They
   * go through when it ends, since a week under way can't change.
   */
  pending?: PendingOrder[];
}

/** A roster change waiting for the week under way to end. */
export interface PendingOrder {
  /** A buy, a sale or a swap. Absent for a trade, whose swap is in `trade`. */
  tx?: Transaction;
  /** A trade a computer manager accepted. */
  trade?: Trade;
  /** The lineup for the order's week once it goes through. */
  starters: string[];
  /** The hero for that week, when the order replaced it. */
  hero?: string;
}

/** A season with its pending orders gone through, in the order they were placed. */
export function withPending(save: SeasonSave): SeasonSave {
  const others = save.others ? Object.fromEntries(Object.entries(save.others).map(([k, v]) => [k, withPending(v)])) : undefined;
  const pending = save.pending ?? [];
  if (!pending.length && !others) return save;
  let out: SeasonSave = { ...save, pending: undefined, ...(others ? { others } : {}) };
  for (const o of pending) out = applyOrder(out, o);
  return out;
}

function applyOrder(s: SeasonSave, o: PendingOrder): SeasonSave {
  const t = o.trade;
  const moves: Transaction[] = t ? tradeMoves(t.give, t.get, t.week, t.at) : o.tx ? [o.tx] : [];
  if (!moves.length) return s;
  const week = String(moves[0].week);
  return {
    ...s,
    trades: t ? [...(s.trades ?? []), t] : s.trades,
    transactions: moves.reduce(recordTransaction, s.transactions ?? []),
    lineups: { ...s.lineups, [week]: o.starters },
    heroes: o.hero ? { ...s.heroes, [week]: o.hero } : s.heroes,
  };
}

/** A person managing a team in a league played online. */
export interface OnlineMember {
  userId: string;
  teamId: string;
  teamName: string;
  /** What other managers call them. */
  manager: string;
}

/** A trade one manager offered another in a league played online. */
export interface TradeOffer {
  id: number;
  season: number;
  /** The week it counts from. */
  week: number;
  fromTeam: string;
  toTeam: string;
  /** What the offering team gives, and what it gets. */
  give: string;
  get: string;
  status: 'open' | 'accepted' | 'declined' | 'withdrawn';
  at: number;
}

/** A league played online, as Supabase has it. */
export interface OnlineLeague {
  /** The league as made, before its admins' edits; its teams are the spots managers take. */
  league: League;
  inviteCode: string;
  members: OnlineMember[];
  /** Drafts that have started, by season. */
  drafts: Record<string, { startedAt: number; lastPickAt?: number; picks: Pick[] }>;
  /** Every manager's season, by `${teamId}:${season}`. */
  seasons: Record<string, SeasonSave>;
  /** Trades between managers, newest last. */
  offers: TradeOffer[];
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
  /** Whether the server lets this account have the demo team. */
  demoAccess: boolean;
  /** Where the demo team's clock stands, in ms. Set while the demo team exists. */
  demoAt?: number;
  /** Leagues played online, by id. Loaded from Supabase after sign-in, never kept on the device. */
  online: Record<string, OnlineLeague>;
}

const STORAGE_KEY = 'stockpickem:v1';

let state: AppState = { hydrated: false, clock: 'live', seasons: {}, leagueScoring: {}, leagueEdits: {}, teamNames: {}, leagues: [], createdLeagues: [], onboarded: false, appearance: 'system', notifications: DEFAULT_NOTIFICATIONS, online: {}, demoAccess: false };
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function emit() {
  for (const l of listeners) l();
}

function persist() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const { hydrated: _h, online: _o, ...rest } = state;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(rest)).catch(() => {});
  }, 300);
}

type ChangeListener = (prev: AppState, next: AppState) => void;
const changeListeners = new Set<ChangeListener>();

/** Hears every change the player makes, but not changes loaded from the server. */
export function onLocalChange(l: ChangeListener) {
  changeListeners.add(l);
  return () => changeListeners.delete(l);
}

function update(fn: (s: AppState) => AppState) {
  const prev = state;
  state = fn(state);
  if (state === prev) return;
  emit();
  persist();
  for (const l of changeListeners) l(prev, state);
}

/** Applies what the server has, without sending it back. */
export function applyRemote(fn: (s: AppState) => AppState) {
  const prev = state;
  state = fn(state);
  if (state === prev) return;
  emit();
  persist();
}

/** What the draft does in a league played online: set by src/online. */
export interface OnlineDraft {
  start(leagueId: string, season: number): void;
  pick(leagueId: string, season: number, pick: Pick): void;
}
let onlineDraft: OnlineDraft | undefined;
export function setOnlineDraft(d: OnlineDraft) {
  onlineDraft = d;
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
      demoAccess: saved.demoAccess ?? false,
      online: {},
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

const overlays = new Map<string, { own: SeasonSave; online: OnlineLeague; me: string | undefined; save: SeasonSave }>();

/**
 * The player's season in a league. In a league played online it carries the
 * draft from the server and the other managers' seasons in `others`.
 */
export function getSeason(s: AppState, leagueId: string, season: number): SeasonSave {
  const key = seasonKey(leagueId, season);
  const own = s.seasons[key] ?? EMPTY_SEASON;
  const online = s.online[leagueId];
  if (!online) return own;
  const me = s.profile?.id;
  const hit = overlays.get(key);
  if (hit && hit.own === own && hit.online === online && hit.me === me) return hit.save;
  const draft = online.drafts[String(season)];
  const accepted = online.offers.filter((o) => o.status === 'accepted' && o.season === season);
  const others: Record<string, SeasonSave> = {};
  let myTeam: string | undefined;
  for (const m of online.members) {
    if (m.userId === me) myTeam = m.teamId;
    else others[m.teamId] = withTrades(online.seasons[`${m.teamId}:${season}`] ?? EMPTY_SEASON, m.teamId, accepted);
  }
  const mine = myTeam ? withTrades(own, myTeam, accepted) : own;
  const save: SeasonSave = { ...mine, picks: draft?.picks, draftStartedAt: draft?.startedAt, lastPickAt: draft?.lastPickAt ?? draft?.startedAt, others };
  overlays.set(key, { own, online, me, save });
  return save;
}

/**
 * A team's season with the trades it agreed with other managers: each is a
 * swap from its week on, and the new stock starts where the old one did.
 */
export function withTrades(save: SeasonSave, teamId: string, accepted: readonly TradeOffer[]): SeasonSave {
  const ours = accepted.filter((o) => o.fromTeam === teamId || o.toTeam === teamId);
  if (!ours.length) return save;
  const transactions = [...(save.transactions ?? [])];
  const lineups = { ...save.lineups };
  for (const o of ours) {
    const drop = o.fromTeam === teamId ? o.give : o.get;
    const add = o.fromTeam === teamId ? o.get : o.give;
    const moves = tradeMoves(drop, add, o.week, o.at);
    transactions.push(...moves);
    const weeks = Object.keys(lineups).map(Number);
    const before = Math.max(0, ...weeks.filter((w) => w <= o.week));
    if (before && !lineups[String(o.week)]) lineups[String(o.week)] = lineups[String(before)];
    // A stock that came in for a starter starts in its place; one given away for nothing leaves the lineup.
    const gone = new Set(tradeStocks(drop));
    for (const w of Object.keys(lineups)) {
      if (Number(w) < o.week) continue;
      let lineup = lineups[w];
      for (const m of moves) if (m.drop && m.add) lineup = lineup.map((x) => (x === m.drop ? m.add! : x));
      lineups[w] = lineup.filter((x) => !gone.has(x));
    }
  }
  transactions.sort((a, b) => a.at - b.at);
  return { ...save, transactions, lineups };
}

export function isOnline(leagueId: string): boolean {
  return !!state.online[leagueId];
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
    if (isOnline(leagueId)) return onlineDraft?.start(leagueId, season);
    updateSeason(leagueId, season, (s) => ({ ...s, picks: [], draftStartedAt: now, lastPickAt: now }));
  },
  addPick(leagueId: string, season: number, pick: Pick, now: number) {
    if (isOnline(leagueId)) {
      updateSeason(leagueId, season, (s) => (s.queue.includes(pick.symbol) ? { ...s, queue: s.queue.filter((q) => q !== pick.symbol) } : s));
      return onlineDraft?.pick(leagueId, season, pick);
    }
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
  /** Places a buy, sale or trade to go through once the week being played ends. */
  queueOrder(leagueId: string, season: number, order: PendingOrder) {
    updateSeason(leagueId, season, (s) => ({ ...s, pending: [...(s.pending ?? []), order] }));
  },
  /** Takes back a pending order. */
  cancelOrder(leagueId: string, season: number, index: number) {
    updateSeason(leagueId, season, (s) => ({ ...s, pending: (s.pending ?? []).filter((_, i) => i !== index) }));
  },
  /** Puts pending orders through, once the week they waited for has ended. */
  settleOrders(leagueId: string, season: number) {
    updateSeason(leagueId, season, (s) => {
      if (!s.pending?.length) return s;
      let out: SeasonSave = { ...s, pending: undefined };
      for (const o of s.pending) out = applyOrder(out, o);
      return out;
    });
  },
  /** A trade both sides agreed: the user's side swaps like any add and drop. */
  trade(leagueId: string, season: number, trade: Trade, starters: string[]) {
    updateSeason(leagueId, season, (s) => ({
      ...s,
      trades: [...(s.trades ?? []), trade],
      transactions: tradeMoves(trade.give, trade.get, trade.week, trade.at).reduce(recordTransaction, s.transactions ?? []),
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
    update((s) => ({ ...s, profile: undefined, online: {}, demoAccess: false, leagues: s.leagues.filter((id) => !s.online[id]) }));
  },
  /** Puts a league made online in the list and picks the player's team there. */
  createdOnline(id: string, online: OnlineLeague) {
    applyRemote((s) => ({ ...s, online: { ...s.online, [id]: online }, leagues: s.leagues.includes(id) ? s.leagues : [...s.leagues, id], activeTeam: id }));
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
  setDemoAccess(demoAccess: boolean) {
    update((s) => (s.demoAccess === demoAccess ? s : { ...s, demoAccess }));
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
