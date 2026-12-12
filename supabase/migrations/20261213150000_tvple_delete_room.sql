-- 방 지우기(발표용 데모 방·시험 방 정리용). 아직 어떤 서버에도 올리지 않음: 지휘 세션이 검토한 뒤 적용한다.
-- tvple_ 로 시작하는 것만 만든다. 방장만 자기 방을 지울 수 있고, 멤버·회차·사진·댓글·복구 기록은 연쇄로 지워진다.
create or replace function public.tvple_delete_room(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.tvple_rooms where id = p_room and owner_id = auth.uid()) then
    raise exception 'only the room owner can delete the room';
  end if;
  delete from public.tvple_rooms where id = p_room;
end $$;

revoke all on function public.tvple_delete_room(uuid) from public, anon;
grant execute on function public.tvple_delete_room(uuid) to authenticated;

-- 사진 파일: 방장이 자기 방 폴더의 파일을 지울 수 있게(방을 지우기 '전에' 파일을 지워야 이 조건이 맞는다)
drop policy if exists tvple_photos_delete_owner on storage.objects;
create policy tvple_photos_delete_owner on storage.objects for delete to authenticated
  using (bucket_id = 'tvple-photos' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$' and exists (
    select 1 from public.tvple_rooms r where r.id = ((storage.foldername(name))[1])::uuid and r.owner_id = auth.uid()));
