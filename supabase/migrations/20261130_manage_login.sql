create or replace function public.check_manage_login(p_source_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_source_hash is null or p_source_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'INVALID_INPUT';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('manage-login:' || p_source_hash, 0));
  perform private.check_rate_limit('manage-login', p_source_hash, 10, interval '15 minutes');
end;
$$;

revoke all on function public.check_manage_login(text) from public, anon, authenticated;
grant execute on function public.check_manage_login(text) to service_role;

create or replace function public.check_manage_password(p_digest text)
returns text
language sql stable security definer set search_path = ''
as $$
  select coalesce((select case when p_digest ~ '^[0-9a-f]{64}$'
    and extensions.crypt(p_digest, value) = value then 'verified' else 'denied' end
    from private.settings where key = 'manage_password_hash'), 'setup');
$$;

create or replace function public.set_initial_manage_password(p_digest text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if p_digest is null or p_digest !~ '^[0-9a-f]{64}$' then raise exception 'INVALID_INPUT'; end if;
  insert into private.settings(key, value)
  values ('manage_password_hash', extensions.crypt(p_digest, extensions.gen_salt('bf', 10)))
  on conflict (key) do nothing;
  return found;
end;
$$;

revoke all on function public.check_manage_password(text), public.set_initial_manage_password(text) from public, anon, authenticated;
grant execute on function public.check_manage_password(text), public.set_initial_manage_password(text) to service_role;

grant delete on public.rsvp, public.guest_photo_uploads to service_role;
