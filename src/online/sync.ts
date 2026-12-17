/**
 * Leagues played online. With Supabase connected, a league the player makes
 * lives on the server, so friends on other devices can join it with its code
 * and play it together: the draft, every manager's lineups, heroes, adds,
 * drops and trades, the admins' edits and scoring, and the player's public
 * team. The app keeps working from its store; this module loads the server's
 * copy into it and sends the player's own changes back.
 *
 * Changes go out a moment after they are made. The server is read again every
 * few seconds while a draft is running, and every six otherwise.
 */
import { Platform } from 'react-native';

import { db } from '@/auth';
import { pickPosition, type Pick } from '@/domain/draft';
import type { ScoringSettings } from '@/domain/points';
import type { League, LeagueEdits } from '@/game/league';
import {
  actions,
  applyRemote,
  getState,
  onLocalChange,
  seasonKey,
  setOnlineDraft,
  type AppState,
  type OnlineLeague,
  type OnlineMember,
  type PublicTeamSave,
  type SeasonSave,
  type TradeOffer,
} from '@/state/store';

const EMPTY: SeasonSave = { lineups: {}, queue: [], autopick: false };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Whether a league id is one the server gave out. Leagues made on a device have other ids. */
export function isOnlineId(id: string): boolean {
  return UUID.test(id);
}

export function newLeagueId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  const hex = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${'89ab'[Math.floor(Math.random() * 4)]}${hex(3)}-${hex(12)}`;
}

/** Whether leagues are played online here. */
export const playsOnline = !!db;

interface LeagueDoc {
  league: League;
  edits?: LeagueEdits;
  scoring?: ScoringSettings | null;
}

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

function myTeamId(o: OnlineLeague, me: string | undefined): string | undefined {
  return o.members.find((m) => m.userId === me)?.teamId;
}

/** What other managers call a player: the start of their email, as they gave it. */
function managerName(email: string | undefined, teamName: string): string {
  const local = email?.split('@')[0]?.replace(/[._-]+/g, ' ').trim();
  if (!local) return teamName;
  return local.charAt(0).toUpperCase() + local.slice(1);
}

/** A season as the server keeps it: no draft, no other teams. */
function stripSeason(save: SeasonSave): SeasonSave {
  const { picks: _p, draftStartedAt: _d, lastPickAt: _l, others: _o, ...rest } = save;
  return rest;
}

// ---------------------------------------------------------------- loading

let loadedFor: string | undefined;
/** Leagues and seasons with changes on their way out: the server's older copy must not overwrite them. */
const outgoing = new Set<string>();
/** Picks being sent, by league and season. */
const picking = new Map<string, number>();

async function load(): Promise<void> {
  const me = getState().profile?.id;
  if (!db || !me || !isOnlineId(me)) return;
  const first = loadedFor !== me;

  const { data: mine, error } = await db.from('league_members').select('league_id').eq('user_id', me);
  if (error) return;
  const ids = (mine ?? []).map((r: { league_id: string }) => r.league_id);

  const none = Promise.resolve({ data: [] as unknown[], error: null });
  const any = ids.length > 0;
  const [leagues, members, drafts, picks, seasons, offers, player] = await Promise.all([
    any ? db.from('leagues').select('id, name, doc, invite_code').in('id', ids) : none,
    any ? db.from('league_members').select('league_id, user_id, team_id, team_name, profiles(email)').in('league_id', ids) : none,
    any ? db.from('league_drafts').select('league_id, season, started_at').in('league_id', ids) : none,
    any ? db.from('league_picks').select('league_id, season, overall, team_id, symbol, made_at').in('league_id', ids).order('overall').limit(5000) : none,
    any ? db.from('team_seasons').select('league_id, season, team_id, user_id, save').in('league_id', ids) : none,
    any ? db.from('trade_offers').select('id, league_id, season, week, from_team, to_team, give, get, status, created_at').in('league_id', ids).order('id') : none,
    first ? db.from('player_saves').select('public_team').eq('user_id', me).maybeSingle() : Promise.resolve(undefined),
  ]);
  if (leagues.error || members.error || drafts.error || picks.error || seasons.error || offers.error) return;
  if (getState().profile?.id !== me) return;

  const online: Record<string, OnlineLeague> = {};
  const docs = new Map<string, LeagueDoc>();
  for (const row of (leagues.data ?? []) as Array<{ id: string; name: string; doc: LeagueDoc; invite_code: string | null }>) {
    if (!row.doc?.league) continue;
    docs.set(row.id, row.doc);
    online[row.id] = { league: { ...row.doc.league, id: row.id }, inviteCode: row.invite_code ?? '', members: [], drafts: {}, seasons: {}, offers: [] };
  }
  for (const m of (members.data ?? []) as unknown as Array<{ league_id: string; user_id: string; team_id: string | null; team_name: string; profiles: { email: string } | { email: string }[] | null }>) {
    const o = online[m.league_id];
    if (!o || !m.team_id) continue;
    const email = Array.isArray(m.profiles) ? m.profiles[0]?.email : m.profiles?.email;
    const member: OnlineMember = { userId: m.user_id, teamId: m.team_id, teamName: m.team_name, manager: managerName(email, m.team_name) };
    o.members.push(member);
  }
  for (const d of (drafts.data ?? []) as Array<{ league_id: string; season: number; started_at: string }>) {
    const o = online[d.league_id];
    if (o) o.drafts[String(d.season)] = { startedAt: Date.parse(d.started_at), picks: [] };
  }
  for (const p of (picks.data ?? []) as Array<{ league_id: string; season: number; overall: number; team_id: string; symbol: string; made_at: string }>) {
    const o = online[p.league_id];
    const draft = o?.drafts[String(p.season)];
    if (!o || !draft) continue;
    const { round, slot } = pickPosition(p.overall, o.league.teams.length);
    draft.picks.push({ overall: p.overall, round, slot, teamId: p.team_id, symbol: p.symbol });
    draft.lastPickAt = Math.max(draft.lastPickAt ?? 0, Date.parse(p.made_at));
  }
  for (const t of (offers.data ?? []) as Array<{ id: number; league_id: string; season: number; week: number; from_team: string; to_team: string; give: string; get: string; status: TradeOffer['status']; created_at: string }>) {
    online[t.league_id]?.offers.push({ id: t.id, season: t.season, week: t.week, fromTeam: t.from_team, toTeam: t.to_team, give: t.give, get: t.get, status: t.status, at: Date.parse(t.created_at) });
  }
  const ownSeasons: Array<{ key: string; save: SeasonSave }> = [];
  for (const s of (seasons.data ?? []) as Array<{ league_id: string; season: number; team_id: string; user_id: string; save: SeasonSave }>) {
    const o = online[s.league_id];
    if (!o) continue;
    const save: SeasonSave = { ...EMPTY, ...(s.save as Partial<SeasonSave>) };
    // A season saved by someone no longer on the team doesn't count.
    if (!o.members.some((m) => m.userId === s.user_id && m.teamId === s.team_id)) continue;
    o.seasons[`${s.team_id}:${s.season}`] = save;
    if (s.user_id === me) ownSeasons.push({ key: seasonKey(s.league_id, s.season), save });
  }

  const serverPublic = (player as { data?: { public_team: PublicTeamSave | null } | null } | undefined)?.data?.public_team ?? undefined;

  applyRemote((s) => {
    const prevOnline = s.online;
    const nextOnline: Record<string, OnlineLeague> = {};
    for (const [id, o] of Object.entries(online)) {
      const prev = prevOnline[id];
      // Keep picks still on their way to the server.
      if (prev) {
        for (const [season, d] of Object.entries(prev.drafts)) {
          if ((picking.get(`${id}:${season}`) ?? 0) > 0) o.drafts[season] = d;
        }
      }
      nextOnline[id] = prev && JSON.stringify(prev) === JSON.stringify(o) ? prev : o;
    }
    const leagueEdits = { ...s.leagueEdits };
    const leagueScoring = { ...s.leagueScoring };
    const teamNames = { ...s.teamNames };
    for (const [id, doc] of docs) {
      if (!outgoing.has(`doc:${id}`)) {
        if (doc.edits && Object.keys(doc.edits).length) leagueEdits[id] = sameOr(s.leagueEdits[id], doc.edits);
        else delete leagueEdits[id];
        if (doc.scoring) leagueScoring[id] = sameOr(s.leagueScoring[id], doc.scoring);
        else delete leagueScoring[id];
      }
      const mine = online[id].members.find((m) => m.userId === me);
      if (mine && !outgoing.has(`name:${id}`)) teamNames[id] = mine.teamName;
    }
    let seasonsNext = s.seasons;
    for (const { key, save } of ownSeasons) {
      if (outgoing.has(`season:${key}`)) continue;
      if (first || !s.seasons[key]) {
        if (seasonsNext === s.seasons) seasonsNext = { ...s.seasons };
        seasonsNext[key] = sameOr(s.seasons[key], save);
      }
    }
    const ids = Object.keys(nextOnline);
    const leaguesList = [...s.leagues.filter((id) => !isOnlineId(id)), ...ids];
    const activeTeam = s.activeTeam && isOnlineId(s.activeTeam) && !nextOnline[s.activeTeam] ? undefined : s.activeTeam;
    return {
      ...s,
      online: nextOnline,
      leagueEdits,
      leagueScoring,
      teamNames,
      seasons: seasonsNext,
      leagues: sameOr(s.leagues, leaguesList),
      activeTeam,
      publicTeam: first && serverPublic ? sameOr(s.publicTeam, serverPublic) : s.publicTeam,
    };
  });

  if (first) {
    loadedFor = me;
    // A public team made on this device before it was saved online goes up now.
    if (!serverPublic && getState().publicTeam) schedule('public', pushPublic);
  }
}

/** The old value when it holds the same, so screens don't redraw for nothing. */
function sameOr<T>(old: T | undefined, next: T): T {
  return old !== undefined && JSON.stringify(old) === JSON.stringify(next) ? old : next;
}

// ---------------------------------------------------------------- sending

const timers = new Map<string, ReturnType<typeof setTimeout>>();

function schedule(key: string, send: () => Promise<void>, ms = 600) {
  outgoing.add(key);
  const t = timers.get(key);
  if (t) clearTimeout(t);
  timers.set(
    key,
    setTimeout(() => {
      timers.delete(key);
      send()
        .catch(() => {})
        .finally(() => {
          if (!timers.has(key)) outgoing.delete(key);
        });
    }, ms),
  );
}

async function pushSeason(leagueId: string, season: number) {
  const s = getState();
  const o = s.online[leagueId];
  const me = s.profile?.id;
  const team = o && myTeamId(o, me);
  const save = s.seasons[seasonKey(leagueId, season)];
  if (!db || !o || !me || !team || !save) return;
  await db
    .from('team_seasons')
    .upsert({ league_id: leagueId, season, team_id: team, user_id: me, save: stripSeason(save), updated_at: new Date().toISOString() }, { onConflict: 'league_id,season,team_id' });
}

async function pushDoc(leagueId: string) {
  const s = getState();
  const o = s.online[leagueId];
  if (!db || !o) return;
  const edits = s.leagueEdits[leagueId] ?? {};
  const doc: LeagueDoc = { league: o.league, edits, scoring: s.leagueScoring[leagueId] ?? null };
  await db.from('leagues').update({ doc, name: (edits.name ?? o.league.name).trim() }).eq('id', leagueId);
  // A manager the admins removed leaves the league; a computer manager takes their team.
  const me = s.profile?.id;
  for (const teamId of edits.removed ?? []) {
    if (o.members.some((m) => m.teamId === teamId && m.userId !== me)) {
      await db.rpc('remove_member', { p_league: leagueId, p_team_id: teamId });
    }
  }
  await load();
}

async function pushName(leagueId: string) {
  const s = getState();
  const name = s.teamNames[leagueId];
  const me = s.profile?.id;
  if (!db || !me || !name) return;
  await db.from('league_members').update({ team_name: name }).eq('league_id', leagueId).eq('user_id', me);
}

async function pushPublic() {
  const s = getState();
  const me = s.profile?.id;
  if (!db || !me || !isOnlineId(me)) return;
  await db.from('player_saves').upsert({ user_id: me, public_team: s.publicTeam ?? null, updated_at: new Date().toISOString() });
}

function onChange(prev: AppState, next: AppState) {
  if (!db || !next.profile) return;
  if (prev.seasons !== next.seasons) {
    for (const [key, save] of Object.entries(next.seasons)) {
      if (prev.seasons[key] === save) continue;
      const cut = key.lastIndexOf(':');
      const leagueId = key.slice(0, cut);
      if (next.online[leagueId]) schedule(`season:${key}`, () => pushSeason(leagueId, Number(key.slice(cut + 1))));
    }
  }
  for (const id of Object.keys(next.online)) {
    if (prev.leagueEdits[id] !== next.leagueEdits[id] || prev.leagueScoring[id] !== next.leagueScoring[id]) schedule(`doc:${id}`, () => pushDoc(id), 300);
    if (prev.teamNames[id] !== next.teamNames[id]) schedule(`name:${id}`, () => pushName(id));
  }
  if (prev.publicTeam !== next.publicTeam && loadedFor === next.profile.id) schedule('public', pushPublic);
}

// ---------------------------------------------------------------- the draft

function setDraft(leagueId: string, season: number, fn: (d: OnlineLeague['drafts'][string] | undefined) => OnlineLeague['drafts'][string] | undefined) {
  applyRemote((s) => {
    const o = s.online[leagueId];
    if (!o) return s;
    const d = fn(o.drafts[String(season)]);
    if (!d) return s;
    return { ...s, online: { ...s.online, [leagueId]: { ...o, drafts: { ...o.drafts, [String(season)]: d } } } };
  });
}

setOnlineDraft({
  start(leagueId, season) {
    const me = getState().profile?.id;
    if (!db || !me) return;
    setDraft(leagueId, season, (d) => d ?? { startedAt: Date.now(), picks: [] });
    void db
      .from('league_drafts')
      .insert({ league_id: leagueId, season, started_by: me })
      .then(() => load());
  },
  pick(leagueId, season, pick: Pick) {
    const me = getState().profile?.id;
    if (!db || !me) return;
    const key = `${leagueId}:${season}`;
    let added = false;
    setDraft(leagueId, season, (d) => {
      if (!d || d.picks.length + 1 !== pick.overall || d.picks.some((p) => p.symbol === pick.symbol)) return undefined;
      added = true;
      return { ...d, picks: [...d.picks, pick], lastPickAt: Date.now() };
    });
    if (!added) return;
    picking.set(key, (picking.get(key) ?? 0) + 1);
    void db
      .from('league_picks')
      .insert({ league_id: leagueId, season, overall: pick.overall, team_id: pick.teamId, symbol: pick.symbol, made_by: me })
      .then(({ error }) => {
        picking.set(key, (picking.get(key) ?? 1) - 1);
        // Someone else's app made this pick first: take the server's draft.
        if (error) return load();
        if (pick.overall % 5 === 0) void load();
      });
  },
});

// ---------------------------------------------------------------- the public API

/** Makes a league on the server, with the player on its first team. */
export async function createOnlineLeague(league: League, teamName: string): Promise<Result<string>> {
  if (!db) return { ok: false, error: 'Leagues can only be made online with Supabase connected.' };
  const doc: LeagueDoc = { league, edits: {}, scoring: null };
  const { data, error } = await db.rpc('create_league', { p_id: league.id, p_name: league.name, p_doc: doc, p_team_name: teamName });
  if (error) return { ok: false, error: friendly(error.message) };
  const me = getState().profile!.id;
  const team = league.teams[0];
  actions.createdOnline(league.id, {
    league,
    inviteCode: String(data),
    members: [{ userId: me, teamId: team.id, teamName: teamName || team.name, manager: 'You' }],
    drafts: {},
    seasons: {},
    offers: [],
  });
  void load();
  return { ok: true, value: league.id };
}

/** Offers another manager a trade: `give` from the player's team for `get` from theirs, from `week` on. */
export async function offerTrade(leagueId: string, season: number, week: number, toTeam: string, give: string, get: string): Promise<Result<void>> {
  const s = getState();
  const o = s.online[leagueId];
  const me = s.profile?.id;
  const fromTeam = o && myTeamId(o, me);
  if (!db || !me || !fromTeam) return { ok: false, error: 'Sign in again to offer a trade.' };
  const { error } = await db.from('trade_offers').insert({ league_id: leagueId, season, week, from_team: fromTeam, to_team: toTeam, from_user: me, give, get });
  if (error) return { ok: false, error: friendly(error.message) };
  await load();
  return { ok: true, value: undefined };
}

/** Accepts or declines a trade offered to the player, or withdraws one they offered. An accepted trade counts from `week`. */
export async function answerTrade(id: number, status: 'accepted' | 'declined' | 'withdrawn', week?: number): Promise<Result<void>> {
  if (!db) return { ok: false, error: 'Trades need Supabase connected.' };
  const { error } = await db.rpc('answer_trade', { p_id: id, p_status: status, p_week: week ?? null });
  await load();
  if (error) return { ok: false, error: friendly(error.message) };
  return { ok: true, value: undefined };
}

/** Joins a league with its code or an invite to it, and loads it. */
export async function joinOnlineLeague(code: string): Promise<Result<string>> {
  if (!db) return { ok: false, error: 'Joining needs Supabase connected.' };
  const { data, error } = await db.rpc('join_league', { p_code: code.trim().toUpperCase() });
  if (error) return { ok: false, error: friendly(error.message) };
  await load();
  return { ok: true, value: String(data) };
}

function friendly(message: string): string {
  if (/league is full/i.test(message)) return 'This league is full: every team has a manager.';
  if (/invite does not work/i.test(message)) return "That code doesn't work. Check it with whoever invited you.";
  if (/could not find the function|does not exist/i.test(message)) return "The league server isn't set up yet. Ask the app's owner to run the database setup.";
  return message;
}

let started = false;
let timer: ReturnType<typeof setTimeout> | undefined;

function draftRunning(): boolean {
  const now = Date.now();
  return Object.values(getState().online).some((o) =>
    Object.values(o.drafts).some((d) => d.picks.length < o.league.teams.length * o.league.settings.rosterSize && now - (d.lastPickAt ?? d.startedAt) < 6 * 3600_000),
  );
}

function tick() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(
    () => {
      load().finally(tick);
    },
    draftRunning() ? 2500 : 6000,
  );
}

/** Loads the player's online leagues now and keeps them fresh. Call once a player is signed in. */
export function startOnlineSync(): () => void {
  if (!db) return () => {};
  if (!started) {
    started = true;
    onLocalChange(onChange);
  }
  loadedFor = undefined;
  void load().finally(tick);
  const onVisible = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') void load();
  };
  if (Platform.OS === 'web' && typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);
  return () => {
    if (timer) clearTimeout(timer);
    timer = undefined;
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible);
  };
}

/** Reads the server again now, after joining a league elsewhere in the app. */
export function refreshOnline(): Promise<void> {
  return load();
}
