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
