-- 방장 사진 지우기 정책 고침: 앞 정책 안의 name이 tvple_rooms.name(방 이름)으로 풀려 조건이 늘 거짓이었고,
-- authenticated는 tvple_rooms를 직접 읽을 권한도 없다. tvple_is_member처럼 security definer 함수로 판단한다.
create or replace function public.tvple_is_owner(p_room uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.tvple_rooms where id = p_room and owner_id = auth.uid()) $$;
revoke all on function public.tvple_is_owner(uuid) from public, anon;
grant execute on function public.tvple_is_owner(uuid) to authenticated;

drop policy if exists tvple_photos_delete_owner on storage.objects;
create policy tvple_photos_delete_owner on storage.objects for delete to authenticated
  using (bucket_id = 'tvple-photos' and (storage.foldername(objects.name))[1] ~ '^[0-9a-f-]{36}$'
         and public.tvple_is_owner(((storage.foldername(objects.name))[1])::uuid));
