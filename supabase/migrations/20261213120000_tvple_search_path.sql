-- 함수 search_path 고정(2026-12-13, 지휘, Supabase 보안 점검 경고).
alter function tvple_next_at(integer, timestamp with time zone) set search_path = public;
alter function tvple_rank_cap() set search_path = public;
