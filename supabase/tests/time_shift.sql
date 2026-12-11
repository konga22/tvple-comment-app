-- 시각을 당겨서 서버 규칙을 확인하는 시험. 시험용 방 하나(아래 rid)만 대상으로 한다.
--  · 대상: tvple_ 표의 그 방 줄뿐(모든 update·함수 호출에 room_id = rid 조건). 다른 방·다른 앱 표는 건드리지 않는다.
--  · 직접 쓰는 문장은 update(시각 칸)와 select뿐이고 delete·drop·truncate는 없다.
--  · tvple_ 함수(add_post·next_round)를 부르면 그 방에 사진·라운드 줄이 새로 생긴다(insert는 함수 안에서만).
--  · 앱은 시각을 당길 수 없어서 round의 시각 칸(auto_open_at, announce_at)을 update한다.
--  · 한 번에 실행되는 시험이라 새 라운드의 created_at 칸도 update로 1초씩 민다(그 방 줄만).
--  · 사용자 둘(방장 A, 멤버 B)은 그 방 members에서 읽고, 함수는 그 사람의 토큰인 것처럼 claim을 설정해 부른다.
-- 실행: npx supabase@latest db query --remote -f supabase/tests/time_shift.sql   (마지막 select 결과가 보고서)
-- 확인할 기대값은 결과의 expect 칸에 적어 두었다.

do $$
declare
  rid uuid := 'd33552fd-2f9d-41ae-bf0d-58995b8c7691';  -- 시험 방 `시험 티비플`
  a uuid; b uuid; r public.tvple_rounds; pa uuid; pb uuid; win_author uuid;
  out jsonb := '{}'::jsonb;
  pa_before int; pb_before int;
begin
  select owner_id into a from public.tvple_rooms where id = rid;
  select user_id into b from public.tvple_members where room_id = rid and user_id <> a limit 1;
  if a is null or b is null then raise exception 'room or members missing'; end if;
  out := out || jsonb_build_object('start_status', (select status from public.tvple_rounds where room_id = rid order by created_at desc limit 1));

  -- 사용자 바꾸기(이 세션 안에서만)
  perform set_config('request.jwt.claim.sub', a::text, false);
  perform set_config('request.jwt.claims', json_build_object('sub', a::text, 'role', 'authenticated')::text, false);

  -- 1) 밤 10시 발표, 사진 2장 이상. 직전 1등이 없으니 1등이 그대로 호스트(streak_skip=false)
  update public.tvple_rounds set announce_at = now() - interval '1 minute'
    where id = (select id from public.tvple_rounds where room_id = rid order by created_at desc limit 1) and status = 'open';
  r := public.tvple_advance(rid);
  select author_id into win_author from public.tvple_posts where id = r.winner_post_id;
  out := out || jsonb_build_object('s1_발표', jsonb_build_object('status', r.status, 'winner_is_A', win_author = a, 'next_host_is_winner', r.next_host_id = win_author, 'streak_skip', r.streak_skip,
    'expect', 'announced, winner 있음, next_host=winner, streak_skip=false'));

  -- 2) 다음 라운드(호스트=1등) → 호스트가 안 깨운 채 저녁 8시가 지남 = 자동 오픈
  r := public.tvple_next_round(rid);
  -- 한 트랜잭션 안이라 now()가 같아 라운드 생성 시각이 겹치므로, 새 라운드의 생성 시각만 1초씩 뒤로 민다(그 방 줄만)
  update public.tvple_rounds set created_at = (select max(created_at) from public.tvple_rounds where room_id = rid and id <> r.id) + interval '1 second' where id = r.id;
  out := out || jsonb_build_object('s2_다음라운드', jsonb_build_object('status', r.status, 'host_is_prev_winner', r.host_id = win_author, 'any_wake', r.any_wake, 'expect', 'idle, host=이전 표지 주인, any_wake=false'));
  update public.tvple_rounds set auto_open_at = now() - interval '1 minute' where id = r.id and status = 'idle';
  r := public.tvple_advance(rid);
  out := out || jsonb_build_object('s2_자동오픈', jsonb_build_object('status', r.status, 'auto_opened', r.auto_opened, 'prompt', r.prompt, 'expect', 'open, auto_opened=true, 오늘 호스트 잠수 문구'));

  -- 3) 같은 사람(1등 A)이 또 1등 → 호스트는 2등(B)에게. A·B 사진, B가 A 사진에 댓글 1개
  perform set_config('request.jwt.claim.sub', a::text, false);
  perform set_config('request.jwt.claims', json_build_object('sub', a::text, 'role', 'authenticated')::text, false);
  pa := (public.tvple_add_post(rid)).id;
  perform set_config('request.jwt.claim.sub', b::text, false);
  perform set_config('request.jwt.claims', json_build_object('sub', b::text, 'role', 'authenticated')::text, false);
  pb := (public.tvple_add_post(rid)).id;
  perform public.tvple_add_comment(pa, .5, .5, '시험 댓글', 'arrow');
  update public.tvple_rounds set announce_at = now() - interval '1 minute' where id = r.id and status = 'open';
  r := public.tvple_advance(rid);
  select author_id into win_author from public.tvple_posts where id = r.winner_post_id;
  out := out || jsonb_build_object('s3_2연속표지', jsonb_build_object('status', r.status, 'winner_is_A', win_author = a, 'streak_skip', r.streak_skip, 'next_host_is_B', r.next_host_id = b,
    'expect', 'winner=A(두 번째 연속), streak_skip=true, next_host=B'));

  -- 4) 사진 1장뿐인 날 → 왕관 없음, 혼자 지킴, 내일은 아무나
  r := public.tvple_next_round(rid);
  -- 한 트랜잭션 안이라 now()가 같아 라운드 생성 시각이 겹치므로, 새 라운드의 생성 시각만 1초씩 뒤로 민다(그 방 줄만)
  update public.tvple_rounds set created_at = (select max(created_at) from public.tvple_rounds where room_id = rid and id <> r.id) + interval '1 second' where id = r.id;
  out := out || jsonb_build_object('s4_호스트', jsonb_build_object('host_is_B', r.host_id = b, 'expect', 'host=B(2등)'));
  update public.tvple_rounds set auto_open_at = now() - interval '1 minute' where id = r.id and status = 'idle';
  r := public.tvple_advance(rid);                         -- 자동 오픈
  pb := (public.tvple_add_post(rid)).id;                  -- 지금 사용자는 B, 사진 1장만
  update public.tvple_rounds set announce_at = now() - interval '1 minute' where id = r.id and status = 'open';
  r := public.tvple_advance(rid);
  out := out || jsonb_build_object('s4_1장', jsonb_build_object('status', r.status, 'winner_null', r.winner_post_id is null, 'solo_is_Bs_post', r.solo_post_id = pb, 'next_host_null', r.next_host_id is null,
    'expect', 'announced, winner 없음, solo=B 사진, next_host 없음'));
  r := public.tvple_next_round(rid);
  -- 한 트랜잭션 안이라 now()가 같아 라운드 생성 시각이 겹치므로, 새 라운드의 생성 시각만 1초씩 뒤로 민다(그 방 줄만)
  update public.tvple_rounds set created_at = (select max(created_at) from public.tvple_rounds where room_id = rid and id <> r.id) + interval '1 second' where id = r.id;
  out := out || jsonb_build_object('s4_다음날', jsonb_build_object('any_wake', r.any_wake, 'host_null', r.host_id is null, 'expect', 'any_wake=true, host 없음'));

  perform set_config('tvple.out', out::text, false);
end $$;

select current_setting('tvple.out')::jsonb as report;
