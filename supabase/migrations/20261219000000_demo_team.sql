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
