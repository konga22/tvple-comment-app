-- 티비플 댓글 앱 서버 표·규칙 (초안, 아직 어떤 서버에도 실행하지 않았다).
-- 한 Supabase 프로젝트를 추억앱 다섯 개가 나눠 쓰므로 표·함수 이름은 모두 tvple_ 로 시작한다.
-- 쓰기는 전부 아래 함수(security definer)로만 한다. 표에는 읽기 정책만 있다.
-- service_role·secret 키는 쓰지 않는다. 앱은 공개(publishable) 키 + 익명 로그인만 쓴다.
-- 사전 조건: 대시보드 Authentication > Sign In / Providers 에서 "Allow anonymous sign-ins" 켜기(사용자가 직접).

create extension if not exists pgcrypto with schema extensions;

-- ===== 표 =====
create table public.tvple_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null check (char_length(name) between 1 and 12),
  owner_id uuid not null,
  recovery_hash text not null,
  recovery_fails int not null default 0,
  recovery_locked_until timestamptz,
  lock boolean not null default true,
  owner_control boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.tvple_members (
  room_id uuid not null references public.tvple_rooms(id) on delete cascade,
  user_id uuid not null,
  name text not null check (char_length(name) between 1 and 8),
  avatar_path text,
  notify boolean not null default true,
  joined boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table public.tvple_rounds (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.tvple_rooms(id) on delete cascade,
  host_id uuid,
  any_wake boolean not null default false,
  status text not null default 'idle' check (status in ('idle','open','announced')),
  prompt text not null default '',
  topic text not null default '',
  auto_open_at timestamptz not null,
  opened_at timestamptz,
  announce_at timestamptz,
  announced_at timestamptz,
  winner_post_id uuid,
  next_host_id uuid,
  streak_skip boolean not null default false,
  solo_post_id uuid,
  auto_opened boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.tvple_rounds (room_id, created_at desc);

create table public.tvple_posts (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.tvple_rooms(id) on delete cascade,
  round_id uuid not null references public.tvple_rounds(id) on delete cascade,
  author_id uuid not null,
  image_path text not null,
  save_open boolean not null default false,
  comments_on boolean not null default true,
  created_at timestamptz not null default now(),
  unique (round_id, author_id)
);

create table public.tvple_comments (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.tvple_rooms(id) on delete cascade,
  round_id uuid not null references public.tvple_rounds(id) on delete cascade,
  post_id uuid not null references public.tvple_posts(id) on delete cascade,
  author_id uuid not null,
  name text not null,
  x real not null check (x between 0 and 1),
  y real not null check (y between 0 and 1),
  text text not null check (char_length(text) between 1 and 20),
  style text not null default 'arrow' check (style in ('arrow','barrage','stamp')),
  taste boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.tvple_comments (post_id, created_at);

-- ===== 읽기 규칙 (RLS) =====
create or replace function public.tvple_is_member(p_room uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tvple_members m where m.room_id = p_room and m.user_id = auth.uid());
$$;

alter table public.tvple_rooms enable row level security;
alter table public.tvple_members enable row level security;
alter table public.tvple_rounds enable row level security;
alter table public.tvple_posts enable row level security;
alter table public.tvple_comments enable row level security;

-- 복구 코드 해시 칸은 읽히지 않게, 방 정보는 보기(view)로 따로 준다.
revoke select on public.tvple_rooms from anon, authenticated;
grant select (id, code, name, owner_id, lock, owner_control, created_at) on public.tvple_rooms to authenticated;
create policy tvple_rooms_read on public.tvple_rooms for select to authenticated using (public.tvple_is_member(id));
create policy tvple_members_read on public.tvple_members for select to authenticated using (public.tvple_is_member(room_id));
create policy tvple_rounds_read on public.tvple_rounds for select to authenticated using (public.tvple_is_member(room_id));
create policy tvple_posts_read on public.tvple_posts for select to authenticated using (public.tvple_is_member(room_id));
create policy tvple_comments_read on public.tvple_comments for select to authenticated using (public.tvple_is_member(room_id));
revoke insert, update, delete on public.tvple_rooms, public.tvple_members, public.tvple_rounds, public.tvple_posts, public.tvple_comments from anon, authenticated;

-- ===== 시간 계산 =====
-- 다음 hour시(서울 시각). 서버 작업 없이 방을 열 때 계산한다.
create or replace function public.tvple_next_at(p_hour int, p_from timestamptz default now()) returns timestamptz
language sql immutable as $$
  select case
    when (date_trunc('day', p_from at time zone 'Asia/Seoul') + make_interval(hours => p_hour)) at time zone 'Asia/Seoul' > p_from
      then (date_trunc('day', p_from at time zone 'Asia/Seoul') + make_interval(hours => p_hour)) at time zone 'Asia/Seoul'
    else (date_trunc('day', p_from at time zone 'Asia/Seoul') + make_interval(days => 1, hours => p_hour)) at time zone 'Asia/Seoul'
  end;
$$;

-- 방 안의 가장 최근 라운드
create or replace function public.tvple_current_round(p_room uuid) returns public.tvple_rounds
language sql stable security definer set search_path = public as $$
  select r from public.tvple_rounds r where r.room_id = p_room order by r.created_at desc limit 1;
$$;

-- 시각이 지났으면 저녁 8시 자동 오픈, 밤 10시 발표를 반영한다. 방을 열 때마다 앱이 부른다.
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
      -- 댓글 수 → 댓글 단 사람 수(중복 없이) → 먼저 올린 사진
      select p.* into w from public.tvple_posts p where p.round_id = r.id
        order by (select count(*) from public.tvple_comments c where c.post_id = p.id) desc,
                 (select count(distinct c.author_id) from public.tvple_comments c where c.post_id = p.id) desc,
                 p.created_at asc limit 1;
      -- 직전 1등과 같은 사람이면 2등(다른 사람)에게 호스트를 넘긴다
      select p.author_id into last_author from public.tvple_rounds pr join public.tvple_posts p on p.id = pr.winner_post_id
        where pr.room_id = p_room and pr.id <> r.id and pr.winner_post_id is not null order by pr.created_at desc limit 1;
      if last_author is not null and last_author = w.author_id then
        select p.author_id into second_author from public.tvple_posts p where p.round_id = r.id and p.author_id <> w.author_id
          order by (select count(*) from public.tvple_comments c where c.post_id = p.id) desc,
                   (select count(distinct c.author_id) from public.tvple_comments c where c.post_id = p.id) desc,
                   p.created_at asc limit 1;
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

-- ===== 방·멤버 =====
-- 방 만들기: 내가 방장. 4자리 복구 코드는 여기서 한 번만 돌려주고 서버에는 해시만 남긴다.
create or replace function public.tvple_create_room(p_name text, p_my_name text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare b bytea := gen_random_bytes(2); code text; rid uuid; rcode text;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  code := lower(substr(encode(gen_random_bytes(8), 'hex'), 1, 10));
  rcode := lpad((1000 + ((get_byte(b,0) * 256 + get_byte(b,1)) % 9000))::text, 4, '0');
  insert into public.tvple_rooms (code, name, owner_id, recovery_hash)
    values (code, coalesce(nullif(trim(p_name), ''), '우리 방'), auth.uid(), crypt(rcode, gen_salt('bf'))) returning id into rid;
  insert into public.tvple_members (room_id, user_id, name, joined) values (rid, auth.uid(), coalesce(nullif(trim(p_my_name), ''), '나'), true);
  insert into public.tvple_rounds (room_id, host_id, auto_open_at) values (rid, auth.uid(), public.tvple_next_at(20));
  return jsonb_build_object('room_id', rid, 'code', code, 'recovery_code', rcode);
end $$;

-- 초대 코드로 들어오기(가입 없음). 이미 멤버면 그대로 돌려준다.
create or replace function public.tvple_join(p_code text, p_my_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare rid uuid;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  select id into rid from public.tvple_rooms where code = p_code;
  if rid is null then raise exception 'no such room'; end if;
  insert into public.tvple_members (room_id, user_id, name) values (rid, auth.uid(), coalesce(nullif(trim(p_my_name), ''), '친구'))
    on conflict (room_id, user_id) do nothing;
  return rid;
end $$;

-- 내 이름·프로필·알림 (내 줄만)
create or replace function public.tvple_update_me(p_room uuid, p_name text, p_avatar_path text, p_notify boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.tvple_members set name = coalesce(nullif(trim(p_name), ''), name), avatar_path = p_avatar_path, notify = coalesce(p_notify, notify)
    where room_id = p_room and user_id = auth.uid();
  update public.tvple_comments set name = (select name from public.tvple_members where room_id = p_room and user_id = auth.uid())
    where room_id = p_room and author_id = auth.uid();
end $$;

-- ===== 방 설정은 방장만 =====
create or replace function public.tvple_update_room_settings(p_room uuid, p_lock boolean, p_owner_control boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.tvple_rooms set lock = coalesce(p_lock, lock), owner_control = coalesce(p_owner_control, owner_control)
    where id = p_room and owner_id = auth.uid();
  if not found then raise exception 'only the room owner can change settings'; end if;
end $$;

create or replace function public.tvple_transfer_owner(p_room uuid, p_to uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.tvple_members where room_id = p_room and user_id = p_to) then raise exception 'not a member'; end if;
  update public.tvple_rooms set owner_id = p_to where id = p_room and owner_id = auth.uid();
  if not found then raise exception 'only the room owner can transfer'; end if;
end $$;

-- 복구 코드로 방장 되찾기. 틀려도 횟수가 남아야 하므로 예외 대신 결과를 돌려준다. 5번 틀리면 60초 막는다.
create or replace function public.tvple_recover_owner(p_room uuid, p_code text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare r public.tvple_rooms;
begin
  if not public.tvple_is_member(p_room) then raise exception 'not a member'; end if;
  select * into r from public.tvple_rooms where id = p_room for update;
  if r.recovery_locked_until is not null and r.recovery_locked_until > now() then
    return jsonb_build_object('ok', false, 'wait', ceil(extract(epoch from (r.recovery_locked_until - now())))::int);
  end if;
  if r.recovery_hash = crypt(coalesce(p_code, ''), r.recovery_hash) then
    update public.tvple_rooms set owner_id = auth.uid(), recovery_fails = 0, recovery_locked_until = null where id = p_room;
    return jsonb_build_object('ok', true);
  end if;
  if r.recovery_fails + 1 >= 5 then
    update public.tvple_rooms set recovery_fails = 0, recovery_locked_until = now() + interval '60 seconds' where id = p_room;
    return jsonb_build_object('ok', false, 'wait', 60);
  end if;
  update public.tvple_rooms set recovery_fails = recovery_fails + 1 where id = p_room;
  return jsonb_build_object('ok', false, 'left', 5 - (r.recovery_fails + 1));
end $$;

-- 방장이 코드를 다시 볼 때마다 새 코드로 바꾼다(옛 코드 무효). 새 코드는 이 호출에서만 보인다.
create or replace function public.tvple_renew_recovery(p_room uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare b bytea := gen_random_bytes(2); rcode text;
begin
  rcode := lpad((1000 + ((get_byte(b,0) * 256 + get_byte(b,1)) % 9000))::text, 4, '0');
  update public.tvple_rooms set recovery_hash = crypt(rcode, gen_salt('bf')) where id = p_room and owner_id = auth.uid();
  if not found then raise exception 'only the room owner can renew'; end if;
  return rcode;
end $$;

-- ===== 하루 흐름 =====
-- 방 깨우기: 호스트(또는 왕관 없던 날 아무나)만. 호스트의 특권은 이것 하나다.
create or replace function public.tvple_wake(p_room uuid, p_prompt text, p_topic text) returns public.tvple_rounds
language plpgsql security definer set search_path = public as $$
declare r public.tvple_rounds;
begin
  r := public.tvple_advance(p_room);
  if r.status <> 'idle' then raise exception 'already open'; end if;
  if not (r.any_wake or r.host_id = auth.uid()) then raise exception 'only the host can wake the room'; end if;
  update public.tvple_rounds set status='open', opened_at=now(), prompt=coalesce(nullif(trim(p_prompt), ''), '뭐해?'),
    topic=coalesce(p_topic, ''), announce_at=public.tvple_next_at(22) where id=r.id returning * into r;
  return r;
end $$;

-- 발표가 끝난 뒤 다음 라운드. 호스트는 발표 때 정해 둔 next_host_id, 없으면 아무나.
create or replace function public.tvple_next_round(p_room uuid) returns public.tvple_rounds
language plpgsql security definer set search_path = public as $$
declare r public.tvple_rounds;
begin
  r := public.tvple_advance(p_room);
  if r.status <> 'announced' then raise exception 'round not announced'; end if;
  insert into public.tvple_rounds (room_id, host_id, any_wake, auto_open_at)
    values (p_room, r.next_host_id, r.next_host_id is null, public.tvple_next_at(20)) returning * into r;
  return r;
end $$;

-- 사진 한 장 올리기(라운드당 1장, 다시 올리면 바꿈). 저장 경로는 서버가 정하고, 앱은 그 경로로 사진을 올린다.
create or replace function public.tvple_add_post(p_room uuid) returns public.tvple_posts
language plpgsql security definer set search_path = public as $$
declare r public.tvple_rounds; p public.tvple_posts; pid uuid;
begin
  r := public.tvple_advance(p_room);
  if r.status <> 'open' then raise exception 'room is not open'; end if;
  select * into p from public.tvple_posts where round_id = r.id and author_id = auth.uid();
  if found then return p; end if;
  pid := gen_random_uuid();
  insert into public.tvple_posts (id, room_id, round_id, author_id, image_path)
    values (pid, p_room, r.id, auth.uid(), p_room::text || '/' || pid::text || '.jpg') returning * into p;
  return p;
end $$;

-- 사진 주인의 저장 허락·댓글 받기 (댓글 받기는 방장이 사진 주인 권한을 켜 둔 방에서만)
create or replace function public.tvple_update_post(p_post uuid, p_save_open boolean, p_comments_on boolean) returns void
language plpgsql security definer set search_path = public as $$
declare p public.tvple_posts; oc boolean;
begin
  select * into p from public.tvple_posts where id = p_post and author_id = auth.uid();
  if not found then raise exception 'not your photo'; end if;
  select owner_control into oc from public.tvple_rooms where id = p.room_id;
  update public.tvple_posts set save_open = coalesce(p_save_open, save_open),
    comments_on = case when oc then coalesce(p_comments_on, comments_on) else comments_on end where id = p_post;
end $$;

-- 댓글 달기: 맛보기(잠금 방에서 오늘 내 사진이 없으면 1개만 공짜)와 댓글 받기 끄기를 서버가 확인한다.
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
  if rm.lock then
    select exists (select 1 from public.tvple_posts where round_id = r.id and author_id = auth.uid()) into mine_posted;
    if not mine_posted then
      select count(*) into mine_count from public.tvple_comments where round_id = r.id and author_id = auth.uid();
      if mine_count >= 1 then raise exception 'lock'; end if;
      taste := true;
    end if;
  end if;
  select name into nm from public.tvple_members where room_id = p.room_id and user_id = auth.uid();
  insert into public.tvple_comments (room_id, round_id, post_id, author_id, name, x, y, text, style, taste)
    values (p.room_id, r.id, p_post, auth.uid(), nm, p_x, p_y, left(trim(p_text), 20), coalesce(p_style, 'arrow'), taste) returning * into c;
  return c;
end $$;

-- 사진 주인이 자기 사진의 댓글 지우기(방장이 사진 주인 권한을 켜 둔 방에서만)
create or replace function public.tvple_delete_comment(p_comment uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.tvple_comments c using public.tvple_posts p, public.tvple_rooms rm
    where c.id = p_comment and p.id = c.post_id and rm.id = c.room_id and rm.owner_control and p.author_id = auth.uid();
  if not found then raise exception 'not allowed'; end if;
end $$;

-- 함수는 로그인한 사람(익명 포함)만 부른다.
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'tvple\_%' loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;

-- ===== 사진 저장소 =====
-- 경로: <room_id>/<post_id>.jpg, 프로필은 <room_id>/avatar_<user_id>.jpg. 같은 방 멤버만 읽고, 내 것만 쓴다.
insert into storage.buckets (id, name, public) values ('tvple-photos', 'tvple-photos', false) on conflict (id) do nothing;

create policy tvple_photos_read on storage.objects for select to authenticated
  using (bucket_id = 'tvple-photos' and public.tvple_is_member(((storage.foldername(name))[1])::uuid));
create policy tvple_photos_write_post on storage.objects for insert to authenticated
  with check (bucket_id = 'tvple-photos' and public.tvple_is_member(((storage.foldername(name))[1])::uuid)
    and (storage.filename(name) = 'avatar_' || auth.uid()::text || '.jpg'
         or exists (select 1 from public.tvple_posts p where p.room_id = ((storage.foldername(name))[1])::uuid
                    and p.author_id = auth.uid() and storage.filename(name) = p.id::text || '.jpg')));

-- 실시간(방 단위 구독)
alter publication supabase_realtime add table public.tvple_posts, public.tvple_comments, public.tvple_rounds;
