-- 프로필 사진을 서버에 저장하기 위한 보강(아직 어떤 서버에도 올리지 않음).
-- 1) 같은 경로(avatar_<user_id>.jpg)를 다시 올릴 수 있게 내 프로필 파일만 덮어쓰기 허용.
-- 2) tvple_update_me 가 이름만 바꿀 때 프로필 경로를 지워 버리던 문제 고침(null이면 그대로, ''이면 지움).
create policy tvple_photos_update_avatar on storage.objects for update to authenticated
  using (bucket_id = 'tvple-photos' and public.tvple_is_member(((storage.foldername(name))[1])::uuid)
         and storage.filename(name) = 'avatar_' || auth.uid()::text || '.jpg')
  with check (bucket_id = 'tvple-photos' and public.tvple_is_member(((storage.foldername(name))[1])::uuid)
         and storage.filename(name) = 'avatar_' || auth.uid()::text || '.jpg');

create or replace function public.tvple_update_me(p_room uuid, p_name text, p_avatar_path text, p_notify boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.tvple_members set
    name = coalesce(nullif(trim(p_name), ''), name),
    avatar_path = case when p_avatar_path is null then avatar_path when p_avatar_path = '' then null else p_avatar_path end,
    notify = coalesce(p_notify, notify)
    where room_id = p_room and user_id = auth.uid();
  update public.tvple_comments set name = (select name from public.tvple_members where room_id = p_room and user_id = auth.uid())
    where room_id = p_room and author_id = auth.uid();
end $$;
revoke all on function public.tvple_update_me(uuid, text, text, boolean) from public, anon;
grant execute on function public.tvple_update_me(uuid, text, text, boolean) to authenticated;
