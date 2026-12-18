-- Ticker League database setup: every file in supabase/migrations, in order.
-- Paste all of it into the Supabase SQL editor and run it. Safe to run again.
-- Built by `npm run db:setup`; edit the migrations, not this file.

-- ===== 20261215000000_init.sql =====
-- Stock Pick'em: accounts, invites, leagues and the choices players make.
-- Prices are not stored here: they are public files on the repo's data branch.
-- Week keys are season * 100 + week, so 2027 week 3 is 202703.

-- Lineups lock when Tokyo opens on a season week's Monday: 00:00 UTC.
-- Week 1 starts on the first Monday on or after 1 January.
create or replace function public.week_lock(p_week_key int)
returns timestamptz
language sql immutable
as $$
  select (
    make_date(p_week_key / 100, 1, 1)
    + ((8 - extract(isodow from make_date(p_week_key / 100, 1, 1))::int) % 7)
    + (p_week_key % 100 - 1) * 7
  )::timestamp at time zone 'UTC';
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null,
  team_name text not null check (char_length(trim(team_name)) between 2 and 24),
  created_at timestamptz not null default now()
);

create table if not exists public.leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 40),
  admin_id uuid not null references public.profiles on delete restrict,
  -- Scoring and roster rules; the app's LeagueSettings.
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.league_members (
  league_id uuid not null references public.leagues on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  team_name text not null check (char_length(trim(team_name)) between 2 and 24),
  joined_at timestamptz not null default now(),
  primary key (league_id, user_id)
);

create table if not exists public.invites (
  code text primary key,
  inviter_id uuid not null references public.profiles on delete cascade,
  email text,
  league_id uuid references public.leagues on delete cascade,
  created_at timestamptz not null default now(),
  used_by uuid references public.profiles on delete set null,
  used_at timestamptz
);

-- One public team a player, playing on from season to season.
create table if not exists public.public_teams (
  user_id uuid primary key references public.profiles on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 24),
  start_week int not null,
  start_roster text[] not null check (cardinality(start_roster) = 14),
  created_at timestamptz not null default now()
);

-- A team is 'public' or a league's id.
create table if not exists public.lineups (
  user_id uuid not null references public.profiles on delete cascade,
  team text not null,
  week_key int not null,
  starters text[] not null check (cardinality(starters) = 10),
  updated_at timestamptz not null default now(),
  primary key (user_id, team, week_key)
);

create table if not exists public.transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  team text not null,
  week_key int not null,
  drop_symbol text not null,
  add_symbol text not null,
  made_at timestamptz not null default now()
);

create table if not exists public.draft_picks (
  league_id uuid not null references public.leagues on delete cascade,
  season int not null,
  overall int not null check (overall > 0),
  user_id uuid not null references public.profiles on delete cascade,
  symbol text not null,
  made_at timestamptz not null default now(),
  primary key (league_id, season, overall),
  -- A stock goes to one team per league and season.
  unique (league_id, season, symbol)
);

create index if not exists lineups_team_week on public.lineups (team, week_key);
create index if not exists transactions_team_week on public.transactions (team, week_key);

-- Membership check used by the policies. Security definer so it can read
-- league_members without recursing into its own policy.
create or replace function public.is_member(p_league uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from league_members where league_id = p_league and user_id = auth.uid());
$$;

-- A team reference the caller can read: their own, public teams, or a league they are in.
create or replace function public.can_see_team(p_team text, p_owner uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select p_owner = auth.uid()
      or p_team = 'public'
      or (p_team ~ '^[0-9a-f-]{36}$' and is_member(p_team::uuid));
$$;

alter table public.profiles enable row level security;
alter table public.leagues enable row level security;
alter table public.league_members enable row level security;
alter table public.invites enable row level security;
alter table public.public_teams enable row level security;
alter table public.lineups enable row level security;
alter table public.transactions enable row level security;
alter table public.draft_picks enable row level security;

-- Profiles: anyone signed in can read team names (for leaderboards); only you change yours.
drop policy if exists "profiles readable" on public.profiles;
create policy "profiles readable" on public.profiles for select to authenticated using (true);
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "members read leagues" on public.leagues;
create policy "members read leagues" on public.leagues for select to authenticated using (is_member(id));
drop policy if exists "anyone starts a league" on public.leagues;
create policy "anyone starts a league" on public.leagues for insert to authenticated with check (admin_id = auth.uid());
drop policy if exists "admin edits league" on public.leagues;
create policy "admin edits league" on public.leagues for update to authenticated using (admin_id = auth.uid()) with check (admin_id = auth.uid());

drop policy if exists "members read members" on public.league_members;
create policy "members read members" on public.league_members for select to authenticated using (is_member(league_id));
drop policy if exists "admin joins own league" on public.league_members;
create policy "admin joins own league" on public.league_members for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from leagues l where l.id = league_id and l.admin_id = auth.uid()));
drop policy if exists "leave a league" on public.league_members;
create policy "leave a league" on public.league_members for delete to authenticated using (user_id = auth.uid());

-- Invites are made by the send-invite function; players see the ones they sent.
drop policy if exists "own invites" on public.invites;
create policy "own invites" on public.invites for select to authenticated using (inviter_id = auth.uid());

drop policy if exists "public teams readable" on public.public_teams;
create policy "public teams readable" on public.public_teams for select to authenticated using (true);
drop policy if exists "own public team" on public.public_teams;
create policy "own public team" on public.public_teams for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "read lineups" on public.lineups;
create policy "read lineups" on public.lineups for select to authenticated using (can_see_team(team, user_id));
drop policy if exists "write own lineups" on public.lineups;
create policy "write own lineups" on public.lineups for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and (team = 'public' or is_member(team::uuid)));

drop policy if exists "read transactions" on public.transactions;
create policy "read transactions" on public.transactions for select to authenticated using (can_see_team(team, user_id));
drop policy if exists "make own transactions" on public.transactions;
create policy "make own transactions" on public.transactions for insert to authenticated
  with check (user_id = auth.uid() and (team = 'public' or is_member(team::uuid)));

drop policy if exists "members read picks" on public.draft_picks;
create policy "members read picks" on public.draft_picks for select to authenticated using (is_member(league_id));
drop policy if exists "members pick for themselves" on public.draft_picks;
create policy "members pick for themselves" on public.draft_picks for insert to authenticated
  with check (user_id = auth.uid() and is_member(league_id));

-- Nothing changes a locked week: lineups and swaps only for weeks that have not started.
create or replace function public.reject_locked_week()
returns trigger
language plpgsql
as $$
begin
  if now() >= week_lock(new.week_key) then
    raise exception 'Week % is locked', new.week_key;
  end if;
  return new;
end;
$$;

drop trigger if exists lineups_unlocked on public.lineups;
create trigger lineups_unlocked before insert or update on public.lineups
  for each row execute function reject_locked_week();
drop trigger if exists transactions_unlocked on public.transactions;
create trigger transactions_unlocked before insert on public.transactions
  for each row execute function reject_locked_week();

-- Sign-up is invite only. The app passes the invite code and team name as user
-- metadata; a new account without a valid, unused invite is refused here, so
-- the rule holds whatever calls the auth API.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_code text := upper(trim(coalesce(new.raw_user_meta_data ->> 'invite', '')));
  v_name text := trim(coalesce(new.raw_user_meta_data ->> 'team_name', ''));
  v_invite invites%rowtype;
begin
  -- The very first account needs no invite: it is the owner who invites everyone else.
  if not exists (select 1 from profiles) then
    insert into profiles (id, email, team_name) values (new.id, new.email, coalesce(nullif(v_name, ''), 'Founders'));
    return new;
  end if;
  select * into v_invite from invites where code = v_code and used_by is null for update;
  if not found then
    raise exception 'Stock Pick''em is invite only';
  end if;
  if v_invite.email is not null and lower(v_invite.email) <> lower(new.email) then
    raise exception 'This invite was sent to another email';
  end if;
  insert into profiles (id, email, team_name) values (new.id, new.email, v_name);
  update invites set used_by = new.id, used_at = now() where code = v_code;
  if v_invite.league_id is not null then
    insert into league_members (league_id, user_id, team_name) values (v_invite.league_id, new.id, v_name);
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- What an invite link shows before sign-up: who sent it, and to which league.
create or replace function public.lookup_invite(p_code text)
returns table (code text, from_team text, league_id uuid, league_name text)
language sql stable security definer set search_path = public
as $$
  select i.code, p.team_name, l.id, l.name
  from invites i
  join profiles p on p.id = i.inviter_id
  left join leagues l on l.id = i.league_id
  where i.code = upper(trim(p_code)) and i.used_by is null;
$$;
grant execute on function public.lookup_invite(text) to anon, authenticated;

-- A signed-in player opening a league invite joins that league.
create or replace function public.accept_invite(p_code text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_invite invites%rowtype;
  v_name text;
begin
  select * into v_invite from invites where code = upper(trim(p_code)) and used_by is null for update;
  if not found or v_invite.league_id is null then
    raise exception 'This invite does not work';
  end if;
  select team_name into v_name from profiles where id = auth.uid();
  insert into league_members (league_id, user_id, team_name) values (v_invite.league_id, auth.uid(), v_name)
    on conflict do nothing;
  update invites set used_by = auth.uid(), used_at = now() where code = v_invite.code;
  return v_invite.league_id;
end;
$$;
grant execute on function public.accept_invite(text) to authenticated;

-- ===== 20261216000000_owner_signup.sql =====
-- Whether the owner's account is still to be made. The first account needs no
-- invite (see handle_new_user), so the app asks this before it insists on one.
create or replace function public.owner_signup_open()
returns boolean
language sql stable security definer set search_path = public
as $$
  select not exists (select 1 from profiles);
$$;
grant execute on function public.owner_signup_open() to anon, authenticated;

-- ===== 20261216000000_sunday_lock.sql =====
-- Lineups lock at 23:59 Central European time (CET, or CEST in summer) on the
-- Sunday before a season week's Monday. Week 1's Monday is the first Monday on
-- or after 1 January.
create or replace function public.week_lock(p_week_key int)
returns timestamptz
language sql immutable
as $$
  select ((
    make_date(p_week_key / 100, 1, 1)
    + ((8 - extract(isodow from make_date(p_week_key / 100, 1, 1))::int) % 7)
    + (p_week_key % 100 - 1) * 7
    - 1
  )::timestamp + interval '23 hours 59 minutes') at time zone 'Europe/Paris';
$$;

-- ===== 20261217000000_notifications.sql =====
-- Which emails a player wants. Reminder times are Central European, the lineup lock's time zone.
alter table public.profiles
  add column if not exists notify_trades boolean not null default true,
  add column if not exists notify_lineup boolean not null default true,
  add column if not exists lineup_reminder_day text not null default 'sunday' check (lineup_reminder_day in ('saturday', 'sunday')),
  add column if not exists lineup_reminder_minute smallint not null default 1080 check (lineup_reminder_minute between 0 and 1439);

-- ===== 20261218000000_online_leagues.sql =====
-- Leagues played online: the league itself, which team each member manages,
-- the draft, and each manager's lineups, heroes, adds, drops and trades.
-- Safe to run more than once.
--
-- A league row keeps the app's League in `doc` (`league`, plus the admins'
-- `edits` and `scoring`). Teams are the league's slots: a member manages one
-- (`league_members.team_id`), computer managers play the rest.

alter table public.leagues add column if not exists doc jsonb not null default '{}'::jsonb;
alter table public.leagues add column if not exists invite_code text;
create unique index if not exists leagues_invite_code on public.leagues (invite_code);
-- The app allows 32 characters; the first schema said 40. Keep the wider check.

alter table public.league_members add column if not exists team_id text;
create unique index if not exists league_members_team on public.league_members (league_id, team_id);

create table if not exists public.league_drafts (
  league_id uuid not null references public.leagues on delete cascade,
  season int not null,
  started_at timestamptz not null default now(),
  started_by uuid references public.profiles on delete set null,
  primary key (league_id, season)
);

-- Every pick of a draft, by whoever made it: a manager for their own team, or
-- any member's app for a computer manager or a manager whose clock ran out.
create table if not exists public.league_picks (
  league_id uuid not null references public.leagues on delete cascade,
  season int not null,
  overall int not null check (overall > 0),
  team_id text not null,
  symbol text not null,
  made_by uuid references public.profiles on delete set null,
  made_at timestamptz not null default now(),
  primary key (league_id, season, overall),
  unique (league_id, season, symbol)
);

-- A manager's season in a league: the app's SeasonSave without the draft.
create table if not exists public.team_seasons (
  league_id uuid not null references public.leagues on delete cascade,
  season int not null,
  team_id text not null,
  user_id uuid not null references public.profiles on delete cascade,
  save jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (league_id, season, team_id)
);

-- What a player keeps outside leagues: their public team.
create table if not exists public.player_saves (
  user_id uuid primary key references public.profiles on delete cascade,
  public_team jsonb,
  updated_at timestamptz not null default now()
);

alter table public.league_drafts enable row level security;
alter table public.league_picks enable row level security;
alter table public.team_seasons enable row level security;
alter table public.player_saves enable row level security;

-- Admins: the league's maker, and the teams its admins have made admins.
create or replace function public.is_league_admin(p_league uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from leagues l
    join league_members m on m.league_id = l.id and m.user_id = auth.uid()
    where l.id = p_league
      and (l.admin_id = auth.uid()
        or coalesce(l.doc -> 'edits' -> 'adminTeamIds', l.doc -> 'league' -> 'adminTeamIds', '[]'::jsonb) ? m.team_id)
  );
$$;

drop policy if exists "admin edits league" on public.leagues;
create policy "admin edits league" on public.leagues for update to authenticated
  using (is_league_admin(id)) with check (is_league_admin(id));

drop policy if exists "rename own team" on public.league_members;
create policy "rename own team" on public.league_members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "members read drafts" on public.league_drafts;
create policy "members read drafts" on public.league_drafts for select to authenticated using (is_member(league_id));
drop policy if exists "members start drafts" on public.league_drafts;
create policy "members start drafts" on public.league_drafts for insert to authenticated
  with check (is_member(league_id) and started_by = auth.uid());

drop policy if exists "members read league picks" on public.league_picks;
create policy "members read league picks" on public.league_picks for select to authenticated using (is_member(league_id));
drop policy if exists "members make league picks" on public.league_picks;
create policy "members make league picks" on public.league_picks for insert to authenticated
  with check (is_member(league_id) and made_by = auth.uid());

drop policy if exists "members read team seasons" on public.team_seasons;
create policy "members read team seasons" on public.team_seasons for select to authenticated using (is_member(league_id));
drop policy if exists "managers save their season" on public.team_seasons;
create policy "managers save their season" on public.team_seasons for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from league_members m where m.league_id = team_seasons.league_id and m.user_id = auth.uid() and m.team_id = team_seasons.team_id)
  );

drop policy if exists "own player save" on public.player_saves;
create policy "own player save" on public.player_saves for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Picks go in order: each one is the next overall pick, and the draft has started.
create or replace function public.next_pick_only()
returns trigger
language plpgsql
as $$
declare
  v_next int;
begin
  if not exists (select 1 from league_drafts where league_id = new.league_id and season = new.season) then
    raise exception 'The draft has not started';
  end if;
  select coalesce(max(overall), 0) + 1 into v_next from league_picks where league_id = new.league_id and season = new.season;
  if new.overall <> v_next then
    raise exception 'Pick % was already made', new.overall;
  end if;
  return new;
end;
$$;

drop trigger if exists league_picks_in_order on public.league_picks;
create trigger league_picks_in_order before insert on public.league_picks
  for each row execute function next_pick_only();

-- A free team in a league: a spot an admin opened first, then the computer
-- managers in league order. Null when every team has a manager.
create or replace function public.free_team(p_league uuid)
returns text
language sql stable security definer set search_path = public
as $$
  select t ->> 'id'
  from leagues l, jsonb_array_elements(coalesce(l.doc -> 'league' -> 'teams', '[]'::jsonb)) with ordinality as e(t, n)
  where l.id = p_league
    and not exists (select 1 from league_members m where m.league_id = l.id and m.team_id = t ->> 'id')
  order by (coalesce(l.doc -> 'edits' -> 'removed', '[]'::jsonb) ? (t ->> 'id')) desc, n
  limit 1;
$$;

-- Puts a player in a league on a free team. Nothing happens if they are in it already.
create or replace function public.add_to_league(p_league uuid, p_user uuid, p_team_name text)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_team text;
begin
  if exists (select 1 from league_members where league_id = p_league and user_id = p_user) then
    -- Members from before teams were assigned get one now.
    if exists (select 1 from league_members where league_id = p_league and user_id = p_user and team_id is null) then
      v_team := free_team(p_league);
      update league_members set team_id = v_team where league_id = p_league and user_id = p_user;
    end if;
    return;
  end if;
  perform 1 from leagues where id = p_league for update;
  v_team := free_team(p_league);
  if v_team is null then
    raise exception 'This league is full';
  end if;
  insert into league_members (league_id, user_id, team_name, team_id)
    values (p_league, p_user, coalesce(nullif(trim(p_team_name), ''), 'My Team'), v_team);
  -- A spot an admin opened is taken again.
  update leagues
    set doc = jsonb_set(doc, '{edits,removed}', (doc -> 'edits' -> 'removed') - v_team)
    where id = p_league and jsonb_typeof(doc -> 'edits' -> 'removed') = 'array';
end;
$$;
revoke execute on function public.add_to_league(uuid, uuid, text) from public, anon, authenticated;

create or replace function public.new_invite_code()
returns text
language plpgsql volatile
as $$
declare
  v_letters text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_code text;
begin
  loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(v_letters, 1 + floor(random() * length(v_letters))::int, 1);
    end loop;
    exit when not exists (select 1 from leagues where invite_code = v_code)
      and not exists (select 1 from invites where code = v_code);
  end loop;
  return v_code;
end;
$$;

-- Makes a league, puts its maker on its first team and gives it an invite code.
create or replace function public.create_league(p_id uuid, p_name text, p_doc jsonb, p_team_name text)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_code text := new_invite_code();
  v_team text := p_doc -> 'league' -> 'teams' -> 0 ->> 'id';
begin
  if auth.uid() is null then
    raise exception 'Sign in to make a league';
  end if;
  insert into leagues (id, name, admin_id, doc, invite_code) values (p_id, trim(p_name), auth.uid(), p_doc, v_code);
  insert into league_members (league_id, user_id, team_name, team_id)
    values (p_id, auth.uid(), coalesce(nullif(trim(p_team_name), ''), 'My Team'), coalesce(v_team, 'you'));
  return v_code;
end;
$$;
grant execute on function public.create_league(uuid, text, jsonb, text) to authenticated;

-- A signed-in player joins a league with its code, or with an invite to it.
create or replace function public.join_league(p_code text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_code text := upper(trim(p_code));
  v_league uuid;
  v_name text;
begin
  if auth.uid() is null then
    raise exception 'Sign in to join a league';
  end if;
  select id into v_league from leagues where invite_code = v_code;
  if v_league is null then
    select league_id into v_league from invites where code = v_code and used_by is null and league_id is not null;
    if v_league is not null then
      update invites set used_by = auth.uid(), used_at = now() where code = v_code;
    end if;
  end if;
  if v_league is null then
    raise exception 'This invite does not work';
  end if;
  select team_name into v_name from profiles where id = auth.uid();
  perform add_to_league(v_league, auth.uid(), v_name);
  return v_league;
end;
$$;
grant execute on function public.join_league(text) to authenticated;

-- The older name for joining from an invite link.
create or replace function public.accept_invite(p_code text)
returns uuid
language sql security definer set search_path = public
as $$
  select join_league(p_code);
$$;
grant execute on function public.accept_invite(text) to authenticated;

-- An admin takes a manager out of the league; a computer manager plays the team until someone joins.
create or replace function public.remove_member(p_league uuid, p_team_id text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not is_league_admin(p_league) then
    raise exception 'Only the league''s admins can remove a team';
  end if;
  delete from league_members where league_id = p_league and team_id = p_team_id and user_id <> auth.uid();
  delete from team_seasons where league_id = p_league and team_id = p_team_id;
end;
$$;
grant execute on function public.remove_member(uuid, text) to authenticated;

-- What an invite link or code shows before joining: who sent it, and to which league.
-- League codes work as invites too, for anyone who has one.
create or replace function public.lookup_invite(p_code text)
returns table (code text, from_team text, league_id uuid, league_name text)
language sql stable security definer set search_path = public
as $$
  select i.code, p.team_name, l.id, l.name
  from invites i
  join profiles p on p.id = i.inviter_id
  left join leagues l on l.id = i.league_id
  where i.code = upper(trim(p_code)) and i.used_by is null
  union all
  select l.invite_code, p.team_name, l.id, l.name
  from leagues l
  join profiles p on p.id = l.admin_id
  where l.invite_code = upper(trim(p_code));
$$;
grant execute on function public.lookup_invite(text) to anon, authenticated;

-- Sign-up is invite only: an invite, or a league's code, which also joins that league.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_code text := upper(trim(coalesce(new.raw_user_meta_data ->> 'invite', '')));
  v_name text := trim(coalesce(new.raw_user_meta_data ->> 'team_name', ''));
  v_invite invites%rowtype;
  v_league uuid;
begin
  -- The very first account needs no invite: it is the owner who invites everyone else.
  if not exists (select 1 from profiles) then
    insert into profiles (id, email, team_name) values (new.id, new.email, coalesce(nullif(v_name, ''), 'Founders'));
    return new;
  end if;
  select id into v_league from leagues where invite_code = v_code and v_code <> '';
  if v_league is not null then
    insert into profiles (id, email, team_name) values (new.id, new.email, v_name);
    perform add_to_league(v_league, new.id, v_name);
    return new;
  end if;
  select * into v_invite from invites where code = v_code and used_by is null for update;
  if not found then
    raise exception 'Ticker League is invite only';
  end if;
  if v_invite.email is not null and lower(v_invite.email) <> lower(new.email) then
    raise exception 'This invite was sent to another email';
  end if;
  insert into profiles (id, email, team_name) values (new.id, new.email, v_name);
  update invites set used_by = new.id, used_at = now() where code = v_code;
  if v_invite.league_id is not null then
    perform add_to_league(v_invite.league_id, new.id, v_name);
  end if;
  return new;
end;
$$;

-- Accounts made before the schema was in place have no profile: give them one,
-- so they can make and join leagues.
insert into public.profiles (id, email, team_name)
select u.id, coalesce(u.email, ''), left(coalesce(nullif(trim(u.raw_user_meta_data ->> 'team_name'), ''), 'My Team'), 24)
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
  and char_length(coalesce(nullif(trim(u.raw_user_meta_data ->> 'team_name'), ''), 'My Team')) >= 2
on conflict do nothing;

-- Members who joined before teams were assigned get one.
do $$
declare
  r record;
begin
  for r in select league_id, user_id, team_name from league_members where team_id is null loop
    perform add_to_league(r.league_id, r.user_id, r.team_name);
  end loop;
end;
$$;

-- Trades between two managers: one offers, the other accepts or declines.
-- (A trade with a computer manager is answered at once by the app and kept in
-- the manager's own season.)
create table if not exists public.trade_offers (
  id bigint generated always as identity primary key,
  league_id uuid not null references public.leagues on delete cascade,
  season int not null,
  -- The week the trade counts from.
  week int not null,
  from_team text not null,
  to_team text not null,
  from_user uuid not null references public.profiles on delete cascade,
  -- What the offering team gives, and what it gets.
  give text not null,
  get text not null,
  status text not null default 'open' check (status in ('open', 'accepted', 'declined', 'withdrawn')),
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
create index if not exists trade_offers_league on public.trade_offers (league_id, season);

alter table public.trade_offers enable row level security;

drop policy if exists "members read trade offers" on public.trade_offers;
create policy "members read trade offers" on public.trade_offers for select to authenticated using (is_member(league_id));
drop policy if exists "managers make trade offers" on public.trade_offers;
create policy "managers make trade offers" on public.trade_offers for insert to authenticated
  with check (
    from_user = auth.uid() and status = 'open'
    and exists (select 1 from league_members m where m.league_id = trade_offers.league_id and m.user_id = auth.uid() and m.team_id = trade_offers.from_team)
    and exists (select 1 from league_members m where m.league_id = trade_offers.league_id and m.team_id = trade_offers.to_team)
  );

-- The manager offered a trade accepts or declines it; the one who offered can withdraw it.
-- An accepted trade counts from p_week when its own week has locked meanwhile.
drop function if exists public.answer_trade(bigint, text);
create or replace function public.answer_trade(p_id bigint, p_status text, p_week int default null)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_offer trade_offers%rowtype;
begin
  select * into v_offer from trade_offers where id = p_id for update;
  if not found or v_offer.status <> 'open' then
    raise exception 'This offer was already answered';
  end if;
  if p_status in ('accepted', 'declined') then
    if not exists (select 1 from league_members where league_id = v_offer.league_id and user_id = auth.uid() and team_id = v_offer.to_team) then
      raise exception 'Only the manager offered the trade can answer it';
    end if;
  elsif p_status = 'withdrawn' then
    if v_offer.from_user <> auth.uid() then
      raise exception 'Only the manager who offered the trade can withdraw it';
    end if;
  else
    raise exception 'Unknown answer %', p_status;
  end if;
  update trade_offers set status = p_status, answered_at = now(), week = greatest(week, coalesce(p_week, week)) where id = p_id;
end;
$$;
grant execute on function public.answer_trade(bigint, text, int) to authenticated;

-- ===== 20261219000000_demo_team.sql =====
-- Accounts that may have the demo team: a league team on a clock of its own, for showing the game.
-- Players can only see whether they are on the list; nobody can add themselves.
-- Add an account in the SQL editor, by its email, which stays out of the app and the repo:
--   insert into public.demo_team_access (user_id) select id from auth.users where email = '<email>' on conflict do nothing;
create table if not exists public.demo_team_access (
  user_id uuid primary key references public.profiles on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.demo_team_access enable row level security;

drop policy if exists "own demo access" on public.demo_team_access;
create policy "own demo access" on public.demo_team_access for select to authenticated using (user_id = auth.uid());

-- ===== 20261220000000_new_user_never_fails.sql =====
-- Making a new account never fails in the database. Before this, an account
-- without an invite code or a team name in its metadata, such as one added in
-- the Supabase dashboard (Authentication > Users > Add user), was refused with
-- "Database error creating new user".
--
-- Now every account gets a profile. The team name falls back to the part of the
-- email before the @, cut to 24 characters. An invite or league code in the
-- metadata still joins its league, and an unused invite sent to the account's
-- email joins its league too, so the dashboard can add an invited player. A
-- full league, or anything else that goes wrong joining, leaves the account
-- without that league instead of refusing it.
--
-- The app's sign-up page still asks for an invite; the database no longer
-- insists on one.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_code text := upper(trim(coalesce(new.raw_user_meta_data ->> 'invite', '')));
  v_name text := trim(coalesce(new.raw_user_meta_data ->> 'team_name', new.raw_user_meta_data ->> 'name', ''));
  v_email text := coalesce(new.email, '');
  v_invite invites%rowtype;
  v_league uuid;
begin
  if char_length(v_name) < 2 then
    v_name := trim(split_part(v_email, '@', 1));
  end if;
  v_name := left(v_name, 24);
  if char_length(trim(v_name)) < 2 then
    v_name := 'My Team';
  end if;

  insert into profiles (id, email, team_name) values (new.id, v_email, v_name)
    on conflict (id) do nothing;

  begin
    if v_code <> '' then
      select id into v_league from leagues where invite_code = v_code;
      if v_league is null then
        select * into v_invite from invites where code = v_code and used_by is null for update;
        if found and v_invite.email is not null and lower(v_invite.email) <> lower(v_email) then
          raise exception 'This invite was sent to another email';
        end if;
      end if;
    end if;
    -- No usable code: an unused invite sent to this email.
    if v_league is null and v_invite.code is null and v_email <> '' then
      select * into v_invite from invites
        where lower(email) = lower(v_email) and used_by is null
        order by created_at desc limit 1 for update;
    end if;
    if v_invite.code is not null then
      update invites set used_by = new.id, used_at = now() where code = v_invite.code;
      v_league := v_invite.league_id;
    end if;
    if v_league is not null then
      perform add_to_league(v_league, new.id, v_name);
    end if;
  exception when others then
    -- An invite sent to another email is the one refusal left: the sign-up page shows it.
    if sqlerrm = 'This invite was sent to another email' then
      raise;
    end if;
    raise warning 'handle_new_user: % could not join a league: %', new.id, sqlerrm;
  end;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
