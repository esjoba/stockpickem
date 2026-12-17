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
