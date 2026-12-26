-- =====================================================================
-- 파워J 여행 콘솔 v3.7.0 서버 업데이트 — 계정 저장(기기 간 동기화) 표 + RLS (2026-12-26)
--
--   Supabase 프로젝트 dvguhjohruxjlynysams(안심핑·작심삼공일과 공유)에서 실행합니다.
--   이 파일은 여행 콘솔 표(travel_user_state) 하나만 만들고, 다른 앱의 표·함수·정책은
--   건드리지 않습니다. 여러 번 실행해도 안전합니다
--     (create table if not exists · create or replace · drop policy if exists).
--   ★ 운영 DB 반영 전 반드시 아래 [백업] 을 먼저 떠 두세요. 이 파일은 스스로 백업을 만들지 않습니다.
--
-- ■ 무엇이 바뀌나 (가산적 — 기존 표 app_reviews·public_app_reviews 등은 손대지 않음)
--   [1] travel_user_state : 로그인 계정(auth.users) 1명당 1행.
--         state jsonb  = 앱의 localStorage 'pjtc.v01.*' 문자열 키 전체를 한 덩어리로
--                        { v:1, app:'pjtc', savedAt, client, ls:{ 키: 값 } } 모양으로 저장합니다.
--                        (약 사진·QR·PDF 첨부는 IndexedDB 에만 있고 이 표에 없습니다)
--         rev bigint   = 낙관적 잠금(조건부 UPDATE 로 덮어쓰기 경합을 막음). 쓰는 쪽이 +1 해서 보냅니다.
--         prev_state   = 직전 state 사본 — 덮어쓰기(충돌 시 '이 기기로 덮기') 전 데이터를 되돌릴 수 있게.
--         client_id    = 마지막으로 저장한 기기 표시(충돌 안내용)
--         state_at     = 기기가 저장한 시각(클라이언트 시계) · updated_at = 서버 시각(트리거)
--   [2] RLS : 로그인한 본인 행만 select / insert / update / delete (auth.uid() = user_id).
--         anon(비로그인)·public 은 전부 차단(권한 revoke).
--         ★ 비로그인 상태의 앱은 이 표를 전혀 쓰지 않습니다 — 로그인은 선택입니다.
--         ★ 남의 행은 RLS 로 보이지 않고, user_id 는 auth.users(id) 외래키(on delete cascade)
--            라서 탈퇴·계정 삭제 때 행이 함께 지워집니다.
--   [3] travel_user_state_touch() 트리거 : insert/update 마다 updated_at = now()
--   [4] 권한 : authenticated 에게 select·insert·update·delete, service_role(회원탈퇴 Edge Function)에게 전체.
--         anon·public revoke. notify pgrst, 'reload schema' 로 PostgREST 스키마 캐시를 다시 읽습니다.
--
-- ■ [백업] 실행 전 1회 — 읽기 전용(어느 표도 건드리지 않음)
--   select count(*) as state_rows from public.travel_user_state;   -- 표가 없으면 오류(아직 미적용) — 무시
--   create schema if not exists travel_backup;
--   create table if not exists travel_backup.v37_user_state as
--     select * from public.travel_user_state;
--   select (select count(*) from travel_backup.v37_user_state) as rows_backed_up;
--   (표가 이미 있을 때만 백업 표가 만들어집니다. 첫 적용이면 빈 표 그대로 두고 진행하세요.)
--
-- ■ 실행 직후 스모크 (SQL Editor)
--   ① select tablename, rowsecurity from pg_tables
--        where schemaname='public' and tablename='travel_user_state';  → rowsecurity = true
--   ② select policyname, cmd from pg_policies where tablename='travel_user_state'; → 정책 4개(select/insert/update/delete)
--   ③ anon 공개키로 GET /rest/v1/travel_user_state?select=user_id&limit=1 → 401/403 (차단 유지)
--   ④ 앱에서 로그인 → 기록 1건 저장 → select user_id, rev, length(state::text), state_at
--        from public.travel_user_state;  → 내 행 1개(rev 1 → 저장할 때마다 +1)
--   ⑤ 다른 계정으로 GET(앱) → 자기 행만 오고 남의 행은 0건
--
-- ■ [되돌리기] v3.7.0 이전으로 (앱도 v3.6.7 로 되돌릴 때 함께 실행)
--   begin;
--   drop policy if exists travel_state_owner_delete on public.travel_user_state;
--   drop policy if exists travel_state_owner_update on public.travel_user_state;
--   drop policy if exists travel_state_owner_insert on public.travel_user_state;
--   drop policy if exists travel_state_owner_select on public.travel_user_state;
--   drop trigger if exists travel_user_state_touch on public.travel_user_state;
--   drop function if exists public.travel_user_state_touch();
--   drop table if exists public.travel_user_state;
--   commit;
--   notify pgrst, 'reload schema';
--   ※ 다른 앱 표(ansim_* · app_reviews 등)는 손대지 않습니다(신규 표만 삭제).
--      앱을 v3.6.7 로 되돌리면 로그인 UI·동기화 코드가 없어서 이 표를 쓰지 않습니다.
-- =====================================================================

begin;

-- ------------------------------------------------------------
-- [1] 계정 저장 표 — 계정(사용자) 1명당 1행
-- ------------------------------------------------------------
create table if not exists public.travel_user_state (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  state      jsonb not null default '{}'::jsonb,
  state_at   timestamptz not null default now(),
  client_id  text not null default '',
  rev        bigint not null default 1,
  prev_state jsonb,
  prev_at    timestamptz,
  updated_at timestamptz not null default now(),
  constraint travel_user_state_state_object check (jsonb_typeof(state) = 'object'),
  constraint travel_user_state_prev_object  check (prev_state is null or jsonb_typeof(prev_state) = 'object'),
  constraint travel_user_state_client_len   check (char_length(client_id) <= 64),
  constraint travel_user_state_state_size   check (octet_length(state::text) <= 2097152),
  constraint travel_user_state_prev_size    check (prev_state is null or octet_length(prev_state::text) <= 2097152),
  constraint travel_user_state_rev_min      check (rev >= 1)
);

comment on table  public.travel_user_state is
  '파워J 여행 콘솔 v3.7.0 — 로그인한 계정의 기기 간 동기화 저장소(1계정 1행). state = 앱 localStorage pjtc.v01.* 전체 스냅샷(첨부 파일은 제외). 본인 행만 RLS 로 접근.';
comment on column public.travel_user_state.state is
  '{"v":1,"app":"pjtc","savedAt":<ms>,"client":"<기기 id>","ls":{"<pjtc.v01.* 키>":"<문자열 값>"}} — 사진·QR·PDF 첨부(IndexedDB)는 들어가지 않음';
comment on column public.travel_user_state.rev is
  '낙관적 잠금 번호. 클라이언트는 PATCH ?rev=eq.<내가 마지막으로 본 rev> 로 보내고 rev=이전+1 을 씁니다. 0행이면 다른 기기가 먼저 저장한 것 → 충돌로 처리';
comment on column public.travel_user_state.prev_state is
  '직전 state 사본 — 덮어쓰기 전 데이터 되돌리기용. 앱의 「되돌리기 보관함」에서만 씁니다';
comment on column public.travel_user_state.state_at is
  '기기가 저장한 시각(클라이언트 시계). updated_at 은 서버 시각(트리거).';

-- ------------------------------------------------------------
-- [2] updated_at 트리거
-- ------------------------------------------------------------
create or replace function public.travel_user_state_touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists travel_user_state_touch on public.travel_user_state;
create trigger travel_user_state_touch
  before insert or update on public.travel_user_state
  for each row execute function public.travel_user_state_touch();

-- ------------------------------------------------------------
-- [3] 권한 — anon/public 전부 차단, 로그인 사용자(authenticated)만 표 접근
-- ------------------------------------------------------------
revoke all on table public.travel_user_state from public, anon;
grant select, insert, update, delete on table public.travel_user_state to authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant all on table public.travel_user_state to service_role;
  end if;
end $$;

-- ------------------------------------------------------------
-- [4] RLS — 로그인한 본인 행만 (auth.uid() = user_id)
-- ------------------------------------------------------------
alter table public.travel_user_state enable row level security;
-- ※ force row level security 는 쓰지 않습니다(service_role·정의자 함수가 그대로 동작하도록).

drop policy if exists travel_state_owner_select on public.travel_user_state;
create policy travel_state_owner_select on public.travel_user_state
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists travel_state_owner_insert on public.travel_user_state;
create policy travel_state_owner_insert on public.travel_user_state
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists travel_state_owner_update on public.travel_user_state;
create policy travel_state_owner_update on public.travel_user_state
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists travel_state_owner_delete on public.travel_user_state;
create policy travel_state_owner_delete on public.travel_user_state
  for delete to authenticated
  using (auth.uid() = user_id);

commit;

notify pgrst, 'reload schema';
