-- 시연용 함수 2개(아직 어떤 서버에도 올리지 않음). 방장만 부를 수 있고, 그 방의 오늘 라운드에만 작용한다.
-- 앱 화면에는 주소에 ?demo=1 이 있을 때만 방 설정 맨 아래에 버튼으로 나온다.

-- 지금 바로 1등 발표: 방이 안 깨어 있으면 깨우고, 시각을 당겨 발표까지 한다.
create or replace function public.tvple_demo_announce(p_room uuid) returns public.tvple_rounds
language plpgsql security definer set search_path = public as $$
declare r public.tvple_rounds;
begin
  if not exists (select 1 from public.tvple_rooms where id = p_room and owner_id = auth.uid()) then
    raise exception 'only the room owner can use demo tools';
  end if;
  r := public.tvple_advance(p_room);
  if r.status = 'idle' then
    update public.tvple_rounds set status='open', opened_at=now(), prompt='시연용으로 바로 깨웠어요', announce_at=now() - interval '1 second' where id = r.id;
  elsif r.status = 'open' then
    update public.tvple_rounds set announce_at = now() - interval '1 second' where id = r.id;
  end if;
  return public.tvple_advance(p_room);
end $$;

-- 오늘 라운드 초기화: 오늘 사진·댓글을 지우고 방이 막 깨어난 상태로 되돌린다(소환 멘트는 그대로).
create or replace function public.tvple_demo_reset(p_room uuid) returns public.tvple_rounds
language plpgsql security definer set search_path = public as $$
declare r public.tvple_rounds;
begin
  if not exists (select 1 from public.tvple_rooms where id = p_room and owner_id = auth.uid()) then
    raise exception 'only the room owner can use demo tools';
  end if;
  select * into r from public.tvple_rounds where room_id = p_room order by created_at desc limit 1 for update;
  delete from public.tvple_posts where round_id = r.id; -- 댓글은 연쇄로 지워진다
  update public.tvple_rounds set status='open', opened_at=coalesce(opened_at, now()), prompt=case when prompt = '' then '뭐해?' else prompt end,
    announce_at=public.tvple_next_at(22), announced_at=null, winner_post_id=null, next_host_id=null, streak_skip=false, solo_post_id=null
    where id = r.id returning * into r;
  return r;
end $$;

revoke all on function public.tvple_demo_announce(uuid), public.tvple_demo_reset(uuid) from public, anon;
grant execute on function public.tvple_demo_announce(uuid), public.tvple_demo_reset(uuid) to authenticated;
