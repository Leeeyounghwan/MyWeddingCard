begin;

do $$
declare
  photo uuid := '10000000-0000-4000-8000-000000000001';
  late_photo uuid := '10000000-0000-4000-8000-000000000002';
  result jsonb;
  cutoff timestamptz := now() + interval '1 hour';
begin
  if exists (select 1 from storage.buckets where id = 'guest-photos' and public) then
    raise exception 'guest photo bucket is public';
  end if;
  if has_table_privilege('anon', 'public.guest_photo_uploads', 'select')
    or has_function_privilege('anon', 'public.reserve_guest_photo(uuid,text,text,integer,text)', 'execute') then
    raise exception 'guests can access internal photo records';
  end if;

  update public.guest_photo_settings set enabled = false where id;
  result := public.reserve_guest_photo(photo, 'test.png', 'image/png', 100, 'test');
  if result->>'error' is distinct from 'NOT_OPEN' then raise exception 'disabled gate failed: %', result; end if;

  update public.guest_photo_settings set enabled = true, closes_at = cutoff, capacity_bytes = 15728640 where id;
  result := public.reserve_guest_photo(photo, 'fixture.svg', 'image/svg+xml', 100, 'test');
  if result->>'error' is distinct from 'INVALID_PHOTO' then raise exception 'type gate failed: %', result; end if;
  result := public.reserve_guest_photo(photo, 'test.png', 'image/png', 100, 'test');
  if result->>'state' is distinct from 'reserved' then raise exception 'reservation failed: %', result; end if;
  if public.confirm_guest_photo(photo) is distinct from 'INCOMPLETE' then raise exception 'missing object accepted'; end if;

  result := public.reserve_guest_photo(photo, 'test.png', 'image/png', 100, 'test');
  if result->>'state' is distinct from 'reserved' then raise exception 'reservation retry failed: %', result; end if;
  result := public.reserve_guest_photo(late_photo, 'other.png', 'image/png', 100, 'other');
  if result->>'error' is distinct from 'CAPACITY_FULL' then raise exception 'pending quota failed: %', result; end if;

  insert into storage.objects (bucket_id, name, metadata)
    values ('guest-photos', photo::text || '.png', '{"size": 99, "mimetype": "image/png"}');
  if public.confirm_guest_photo(photo) is distinct from 'INVALID_PHOTO' then raise exception 'wrong size accepted'; end if;
  update storage.objects set metadata = '{"size": 100, "mimetype": "image/png"}'
    where bucket_id = 'guest-photos' and name = photo::text || '.png';
  if public.confirm_guest_photo(photo) is distinct from 'RECEIVED'
    or public.confirm_guest_photo(photo) is distinct from 'RECEIVED' then raise exception 'receipt retry failed'; end if;
  result := public.reserve_guest_photo(photo, 'test.png', 'image/png', 100, 'test');
  if result->>'state' is distinct from 'received' then raise exception 'received file was reissued: %', result; end if;

  update public.guest_photo_settings set capacity_bytes = 31457280 where id;
  result := public.reserve_guest_photo(late_photo, 'other.png', 'image/png', 100, 'other');
  if result->>'state' is distinct from 'reserved' then raise exception 'second reservation failed: %', result; end if;
  insert into storage.objects (bucket_id, name, metadata, created_at)
    values ('guest-photos', late_photo::text || '.png', '{"size": 100, "mimetype": "image/png"}', cutoff);
  if public.confirm_guest_photo(late_photo) is distinct from 'CLOSED' then raise exception 'late object accepted'; end if;

  update public.guest_photo_settings set closes_at = now() - interval '1 second' where id;
  result := public.reserve_guest_photo('10000000-0000-4000-8000-000000000003', 'third.png', 'image/png', 100, 'other');
  if result->>'error' is distinct from 'CLOSED' then raise exception 'late reservation accepted: %', result; end if;
end;
$$;

rollback;
