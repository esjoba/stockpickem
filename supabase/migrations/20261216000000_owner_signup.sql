-- Whether the owner's account is still to be made. The first account needs no
-- invite (see handle_new_user), so the app asks this before it insists on one.
create or replace function public.owner_signup_open()
returns boolean
language sql stable security definer set search_path = public
as $$
  select not exists (select 1 from profiles);
$$;
grant execute on function public.owner_signup_open() to anon, authenticated;
