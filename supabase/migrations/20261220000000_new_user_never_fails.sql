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
