insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('guest-photos', 'guest-photos', false, 15728640, array['image/jpeg', 'image/png', 'image/heic', 'image/heif'])
on conflict (id) do update
set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Keep this bucket closed even when the project has a permissive policy for other buckets.
drop policy if exists guest_photos_require_server on storage.objects;
create policy guest_photos_require_server on storage.objects as restrictive for all to anon, authenticated
  using (bucket_id <> 'guest-photos') with check (bucket_id <> 'guest-photos');

create table if not exists public.guest_photo_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  closes_at timestamptz not null default '2027-05-10 00:00:00+09',
  capacity_bytes bigint not null default 734003200 check (capacity_bytes >= 15728640)
);

insert into public.guest_photo_settings (id) values (true) on conflict do nothing;

create table if not exists public.guest_photo_uploads (
  id uuid primary key,
  object_name text not null unique,
  original_name text not null,
  content_type text not null,
  byte_size integer not null check (byte_size between 1 and 15728640),
  source_hash text not null,
  created_at timestamptz not null default now(),
  reserved_until timestamptz not null,
  received_at timestamptz
);

create index if not exists guest_photo_uploads_source_created_idx on public.guest_photo_uploads (source_hash, created_at);
create index if not exists guest_photo_uploads_created_idx on public.guest_photo_uploads (created_at);

alter table public.guest_photo_settings enable row level security;
alter table public.guest_photo_uploads enable row level security;
revoke all on public.guest_photo_settings, public.guest_photo_uploads from public, anon, authenticated;
grant select on public.guest_photo_settings, public.guest_photo_uploads to service_role;

create or replace function public.reserve_guest_photo(
  p_id uuid, p_name text, p_content_type text, p_size integer, p_source_hash text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  settings public.guest_photo_settings%rowtype;
  upload public.guest_photo_uploads%rowtype;
  object_path text;
  extension text;
  used_bytes bigint;
  reserved_bytes bigint;
begin
  extension := case p_content_type when 'image/jpeg' then 'jpg' when 'image/png' then 'png'
    when 'image/heic' then 'heic' when 'image/heif' then 'heif' end;
  if p_id is null or extension is null or p_size is null or p_size not between 1 and 15728640
    or p_name is null or char_length(p_name) not between 1 and 255 or p_source_hash is null then
    return jsonb_build_object('error', 'INVALID_PHOTO');
  end if;

  -- The singleton lock keeps concurrent reservations within the same storage budget.
  select * into settings from public.guest_photo_settings where id for update;
  if not found then return jsonb_build_object('error', 'NOT_OPEN'); end if;
  select * into upload from public.guest_photo_uploads where id = p_id;
  if found then
    if upload.byte_size <> p_size or upload.content_type <> p_content_type or upload.original_name <> p_name then
      return jsonb_build_object('error', 'INVALID_PHOTO');
    end if;
    if upload.received_at is not null then return jsonb_build_object('state', 'received'); end if;
    if exists (select 1 from storage.objects where bucket_id = 'guest-photos' and name = upload.object_name) then
      return jsonb_build_object('state', 'uploaded');
    end if;
  end if;
  if not settings.enabled then return jsonb_build_object('error', 'NOT_OPEN'); end if;
  if clock_timestamp() >= settings.closes_at then return jsonb_build_object('error', 'CLOSED'); end if;

  if upload.id is null and ((select count(*) from public.guest_photo_uploads
    where source_hash = p_source_hash and created_at >= now() - interval '10 minutes') >= 30
    or (select count(*) from public.guest_photo_uploads where created_at >= now() - interval '1 minute') >= 120) then
    return jsonb_build_object('error', 'RATE_LIMITED');
  end if;

  select
    (select coalesce(sum(coalesce((metadata->>'size')::bigint, 15728640)), 0)
      from storage.objects where bucket_id = 'guest-photos'),
    (select count(*) * 15728640 from public.guest_photo_uploads u
      where u.id <> p_id and u.received_at is null and u.reserved_until > clock_timestamp()
      and not exists (select 1 from storage.objects o where o.bucket_id = 'guest-photos' and o.name = u.object_name))
    into used_bytes, reserved_bytes;
  if used_bytes + reserved_bytes + 15728640 > settings.capacity_bytes then
    return jsonb_build_object('error', 'CAPACITY_FULL');
  end if;

  object_path := p_id::text || '.' || extension;
  insert into public.guest_photo_uploads (id, object_name, original_name, content_type, byte_size, source_hash, reserved_until)
    values (p_id, object_path, p_name, p_content_type, p_size, p_source_hash, clock_timestamp() + interval '2 hours 5 minutes')
    on conflict (id) do update set reserved_until = excluded.reserved_until;
  return jsonb_build_object('state', 'reserved', 'path', object_path);
end;
$$;

create or replace function public.confirm_guest_photo(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  upload public.guest_photo_uploads%rowtype;
  stored storage.objects%rowtype;
begin
  select * into upload from public.guest_photo_uploads where id = p_id for update;
  if not found then return 'NOT_FOUND'; end if;
  if upload.received_at is not null then return 'RECEIVED'; end if;
  select * into stored from storage.objects where bucket_id = 'guest-photos' and name = upload.object_name;
  if not found then return 'INCOMPLETE'; end if;
  if stored.created_at >= (select closes_at from public.guest_photo_settings where id) then return 'CLOSED'; end if;
  if (stored.metadata->>'size')::bigint is distinct from upload.byte_size::bigint
    or stored.metadata->>'mimetype' is distinct from upload.content_type then return 'INVALID_PHOTO'; end if;
  update public.guest_photo_uploads set received_at = clock_timestamp() where id = p_id;
  return 'RECEIVED';
end;
$$;

revoke all on function public.reserve_guest_photo(uuid, text, text, integer, text) from public, anon, authenticated;
revoke all on function public.confirm_guest_photo(uuid) from public, anon, authenticated;
grant execute on function public.reserve_guest_photo(uuid, text, text, integer, text) to service_role;
grant execute on function public.confirm_guest_photo(uuid) to service_role;
