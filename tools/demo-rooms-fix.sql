-- 서버 시연 방 3개: 이름 구분 + 지난 표지 시각 옮기기. 적용은 관리자 권한 SQL 창에서, 위에서부터 차례로.
-- 방 ID: 제주 2263b29e-… / MT b6b4ab0f-… / 수아 d9062fc3-… (docs/작업일지.md 참고)

-- ===== 0) 적용 전 세기 (바뀌는 줄 수) =====
-- 이름: 3행이어야 한다
select id, name from tvple_rooms
 where id in ('2263b29e-6554-44b0-9926-6ab641965aee','b6b4ab0f-90d6-449e-b181-f43e01e05c4d','d9062fc3-3028-491f-9e32-dba08655df3d');
-- 지난 표지(발표 끝난 라운드): 방마다 2개, 합 6행이어야 한다. 사진·댓글 수는 그 라운드에 달린 것
select r.room_id, r.prompt, r.created_at, r.announced_at,
       (select count(*) from tvple_posts p where p.round_id = r.id) as 사진,
       (select count(*) from tvple_comments c where c.round_id = r.id) as 댓글
  from tvple_rounds r
 where r.room_id in ('2263b29e-6554-44b0-9926-6ab641965aee','b6b4ab0f-90d6-449e-b181-f43e01e05c4d','d9062fc3-3028-491f-9e32-dba08655df3d')
   and r.status = 'announced'
 order by r.room_id, r.created_at;

-- ===== 1) 이름 바꾸기 (12자 제한 안, 3행) =====
update tvple_rooms set name = '발표 · 제주 졸업여행' where id = '2263b29e-6554-44b0-9926-6ab641965aee';
update tvple_rooms set name = '발표 · 과 동기 MT'    where id = 'b6b4ab0f-90d6-449e-b181-f43e01e05c4d';
update tvple_rooms set name = '발표 · 수아 생일'     where id = 'd9062fc3-3028-491f-9e32-dba08655df3d';

-- ===== 2) 지난 표지 시각을 어제·그제로 =====
-- 방마다 지난 표지가 2개: 최근 것 = 어제(1일 전), 그 전 것 = 그제(2일 전). 오늘 라운드·오늘 사진은 건드리지 않는다.
-- 그 라운드의 라운드·사진·댓글 시각을 같은 날 수만큼 함께 당겨서 순서가 안 깨진다.
-- 날짜는 한국 시간 기준이고, 몇 번 돌려도 같은 결과(이미 옮겼으면 0일 이동)다. 한 문장이라 중간에 끊겨도 반만 바뀌지 않는다.
with s as (
  select id as round_id,
         ((now() at time zone 'Asia/Seoul')::date - (row_number() over (partition by room_id order by created_at desc))::int)
           - (created_at at time zone 'Asia/Seoul')::date as days
    from tvple_rounds
   where room_id in ('2263b29e-6554-44b0-9926-6ab641965aee','b6b4ab0f-90d6-449e-b181-f43e01e05c4d','d9062fc3-3028-491f-9e32-dba08655df3d')
     and status = 'announced'
),
c as (update tvple_comments x set created_at = x.created_at + s.days * interval '1 day' from s where x.round_id = s.round_id returning 1),
p as (update tvple_posts    x set created_at = x.created_at + s.days * interval '1 day' from s where x.round_id = s.round_id returning 1),
r as (update tvple_rounds   x set created_at   = x.created_at   + s.days * interval '1 day',
                                  auto_open_at = x.auto_open_at + s.days * interval '1 day',
                                  opened_at    = x.opened_at    + s.days * interval '1 day',
                                  announce_at  = x.announce_at  + s.days * interval '1 day',
                                  announced_at = x.announced_at + s.days * interval '1 day'
                             from s where x.id = s.round_id returning 1)
select (select count(*) from r) as 라운드, (select count(*) from p) as 사진, (select count(*) from c) as 댓글;

-- ===== 3) 적용 뒤 확인 =====
select r.room_id, r.prompt, r.created_at, r.announced_at,
       (select min(p.created_at) from tvple_posts p where p.round_id = r.id) as 첫사진,
       (select max(c.created_at) from tvple_comments c where c.round_id = r.id) as 끝댓글
  from tvple_rounds r
 where r.room_id in ('2263b29e-6554-44b0-9926-6ab641965aee','b6b4ab0f-90d6-449e-b181-f43e01e05c4d','d9062fc3-3028-491f-9e32-dba08655df3d')
 order by r.room_id, r.created_at;
