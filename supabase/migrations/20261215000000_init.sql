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
