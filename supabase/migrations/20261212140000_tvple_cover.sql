-- 오늘의 표지 기준 (사용자 결정 12/12: 순위 경쟁을 빼고 '오늘의 표지'로. 밤 10시 결산은 유지. 아직 서버에 안 올림)
-- 순서: ① 댓글 단 사람 수(사진 주인 본인은 제외) → ② 댓글 수(본인 댓글 제외, 사람당 최대 cap개까지만 셈) → ③ 먼저 올린 사진
-- cap: 선택 사항. 사진당 한 사람이 5개까지만 점수로 센다(더 달아도 화면에는 그대로 보이고 점수만 안 늘어난다).
--      cap을 쓰지 않으려면 tvple_rank_cap() 의 반환값을 1000000으로 바꾼다.
-- 이전(v1)은 댓글 수 → 댓글 단 사람 수 → 먼저 올린 사진이고 내 사진에 단 내 댓글도 셌다. 내부 칸·함수 이름(winner_post_id 등)은 그대로 둔다(화면 글만 '표지'로 바뀜).
-- 바뀌는 것: tvple_advance 안의 순위 계산만. 다른 함수·표는 그대로.

create or replace function public.tvple_rank_cap() returns int language sql immutable as $$ select 5 $$;

-- 한 라운드의 사진을 v2 점수로 정렬해 돌려준다. 점수 칸(people, pts)도 함께 돌려줘 화면·시험에서 볼 수 있다.
create or replace function public.tvple_ranked(p_round uuid, p_exclude_author uuid default null)
returns table (post_id uuid, author_id uuid, people int, pts int, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.author_id,
         coalesce((select count(distinct c.author_id)::int from public.tvple_comments c
                    where c.post_id = p.id and c.author_id <> p.author_id), 0),
         coalesce((select sum(least(g.n, public.tvple_rank_cap()))::int
                     from (select count(*) n from public.tvple_comments c
                            where c.post_id = p.id and c.author_id <> p.author_id group by c.author_id) g), 0),
         p.created_at
    from public.tvple_posts p
   where p.round_id = p_round and (p_exclude_author is null or p.author_id <> p_exclude_author)
   order by 3 desc, 4 desc, p.created_at asc
$$;
revoke all on function public.tvple_rank_cap(), public.tvple_ranked(uuid, uuid) from public, anon;
grant execute on function public.tvple_rank_cap(), public.tvple_ranked(uuid, uuid) to authenticated;

create or replace function public.tvple_advance(p_room uuid) returns public.tvple_rounds
language plpgsql security definer set search_path = public as $$
declare r public.tvple_rounds; first_id uuid; last_author uuid; w public.tvple_posts; second_author uuid; n int;
begin
  if not public.tvple_is_member(p_room) then raise exception 'not a member'; end if;
  select * into r from public.tvple_rounds where room_id = p_room order by created_at desc limit 1 for update;
  if r.status = 'idle' and now() >= r.auto_open_at then
    update public.tvple_rounds set status='open', opened_at=auto_open_at, prompt='오늘 호스트 잠수! 아무나 첫 컷 던져',
      auto_opened=true, announce_at=public.tvple_next_at(22) where id=r.id returning * into r;
  end if;
  if r.status = 'open' and now() >= r.announce_at then
    select count(*) into n from public.tvple_posts where round_id = r.id;
    if n >= 2 then
      select p.* into w from public.tvple_posts p join public.tvple_ranked(r.id) k on k.post_id = p.id order by k.people desc, k.pts desc, k.created_at asc limit 1;
      select p.author_id into last_author from public.tvple_rounds pr join public.tvple_posts p on p.id = pr.winner_post_id
        where pr.room_id = p_room and pr.id <> r.id and pr.winner_post_id is not null order by pr.created_at desc limit 1;
      if last_author is not null and last_author = w.author_id then
        select k.author_id into second_author from public.tvple_ranked(r.id, w.author_id) k limit 1;
        update public.tvple_rounds set status='announced', announced_at=now(), winner_post_id=w.id, next_host_id=second_author, streak_skip=(second_author is not null) where id=r.id returning * into r;
      else
        update public.tvple_rounds set status='announced', announced_at=now(), winner_post_id=w.id, next_host_id=w.author_id, streak_skip=false where id=r.id returning * into r;
      end if;
    else
      select id into first_id from public.tvple_posts where round_id = r.id limit 1;
      update public.tvple_rounds set status='announced', announced_at=now(), winner_post_id=null, solo_post_id=first_id, next_host_id=null where id=r.id returning * into r;
    end if;
  end if;
  return r;
end $$;
revoke all on function public.tvple_advance(uuid) from public, anon;
grant execute on function public.tvple_advance(uuid) to authenticated;
