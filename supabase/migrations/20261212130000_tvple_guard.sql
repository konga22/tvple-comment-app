-- 청중이 만져 볼 때를 대비한 막이(아직 어떤 서버에도 올리지 않음).
-- 1) 방장 복구 코드 시도 제한을 방 하나 전체가 아니라 사용자(익명 id)마다 5번/60초로 하고, 방 전체는 분당 30번까지만 받는다.
--    (방 전체로만 막으면 장난으로 5번 틀려 진짜 방장을 막을 수 있다.)
-- 2) 댓글은 같은 사람이 2초 안에 또 달 수 없다(연타·도배 방지).

create table if not exists public.tvple_recovery_log (
  room_id uuid not null references public.tvple_rooms(id) on delete cascade,
  user_id uuid not null,
  at timestamptz not null default now()
);
create index if not exists tvple_recovery_log_idx on public.tvple_recovery_log (room_id, user_id, at);
alter table public.tvple_recovery_log enable row level security; -- 정책 없음: 클라이언트는 읽지도 쓰지도 못하고 함수만 쓴다

create or replace function public.tvple_recover_owner(p_room uuid, p_code text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare r public.tvple_rooms; mine int; everyone int; oldest timestamptz;
begin
  if not public.tvple_is_member(p_room) then raise exception 'not a member'; end if;
  select * into r from public.tvple_rooms where id = p_room for update;
  delete from public.tvple_recovery_log where room_id = p_room and at < now() - interval '10 minutes';
  select count(*), min(at) into mine, oldest from public.tvple_recovery_log
    where room_id = p_room and user_id = auth.uid() and at > now() - interval '60 seconds';
  select count(*) into everyone from public.tvple_recovery_log where room_id = p_room and at > now() - interval '60 seconds';
  if mine >= 5 then
    return jsonb_build_object('ok', false, 'wait', greatest(1, ceil(extract(epoch from (oldest + interval '60 seconds' - now())))::int));
  end if;
  if everyone >= 30 then return jsonb_build_object('ok', false, 'wait', 60); end if;
  if r.recovery_hash = crypt(coalesce(p_code, ''), r.recovery_hash) then
    update public.tvple_rooms set owner_id = auth.uid() where id = p_room;
    delete from public.tvple_recovery_log where room_id = p_room and user_id = auth.uid();
    return jsonb_build_object('ok', true);
  end if;
  insert into public.tvple_recovery_log (room_id, user_id) values (p_room, auth.uid());
  if mine + 1 >= 5 then return jsonb_build_object('ok', false, 'wait', 60); end if;
  return jsonb_build_object('ok', false, 'left', 5 - (mine + 1));
end $$;

create or replace function public.tvple_add_comment(p_post uuid, p_x real, p_y real, p_text text, p_style text) returns public.tvple_comments
language plpgsql security definer set search_path = public as $$
declare p public.tvple_posts; r public.tvple_rounds; rm public.tvple_rooms; mine_posted boolean; mine_count int; taste boolean := false; c public.tvple_comments; nm text;
begin
  select * into p from public.tvple_posts where id = p_post;
  if not found or not public.tvple_is_member(p.room_id) then raise exception 'no such photo'; end if;
  r := public.tvple_advance(p.room_id);
  if r.status <> 'open' or r.id <> p.round_id then raise exception 'closed'; end if;
  select * into rm from public.tvple_rooms where id = p.room_id;
  if rm.owner_control and not p.comments_on then raise exception 'comments off'; end if;
  if exists (select 1 from public.tvple_comments where author_id = auth.uid() and room_id = p.room_id and created_at > clock_timestamp() - interval '2 seconds') then
    raise exception 'too fast';
  end if;
  if rm.lock then
    select exists (select 1 from public.tvple_posts where round_id = r.id and author_id = auth.uid()) into mine_posted;
    if not mine_posted then
      select count(*) into mine_count from public.tvple_comments where round_id = r.id and author_id = auth.uid();
      if mine_count >= 1 then raise exception 'lock'; end if;
      taste := true;
    end if;
  end if;
  select name into nm from public.tvple_members where room_id = p.room_id and user_id = auth.uid();
  insert into public.tvple_comments (room_id, round_id, post_id, author_id, name, x, y, text, style, taste, created_at)
    values (p.room_id, r.id, p_post, auth.uid(), nm, p_x, p_y, left(trim(p_text), 20), coalesce(p_style, 'arrow'), taste, clock_timestamp()) returning * into c;
  return c;
end $$;

revoke all on function public.tvple_recover_owner(uuid, text), public.tvple_add_comment(uuid, real, real, text, text) from public, anon;
grant execute on function public.tvple_recover_owner(uuid, text), public.tvple_add_comment(uuid, real, real, text, text) to authenticated;
