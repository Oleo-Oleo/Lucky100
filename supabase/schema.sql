-- ============================================================
-- LUCKY 100 - Supabase 데이터베이스 스키마 및 보안(RLS) 설정
-- Supabase SQL Editor에 전체 내용을 붙여넣고 실행하세요.
-- ============================================================

-- 1. 확장 기능 활성화
create extension if not exists pgcrypto;

-- 2. 관리자 화이트리스트 테이블 (이메일 기반 이중 보안)
create table if not exists public.admin_users (
  email text primary key,
  created_at timestamptz not null default now()
);

-- 3. 참가자 테이블 (개인정보 포함: 일반 참가자 직접 조회 불가)
create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  student_id text not null,
  name text not null,
  number integer not null unique,
  created_at timestamptz not null default now()
);

-- 4. 사이트 설정 및 디자인 테이블 (단일 행 id = 1)
create table if not exists public.app_settings (
  id integer primary key default 1 check (id = 1),
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 5. 추첨 기록 테이블 (당첨 번호만 저장, 개인정보 저장 안 함)
create table if not exists public.draws (
  id uuid primary key default gen_random_uuid(),
  round integer not null default 1,
  drawn_number integer not null,
  status text not null default 'completed' check (status in ('drawing', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

-- 기본 설정 초기 데이터 삽입
insert into public.app_settings (id, settings)
values (
  1,
  '{
    "siteTitle": "LUCKY 100",
    "siteSubtitle": "학급 행사 부스 행운의 로또 추첨",
    "noticeEnabled": true,
    "noticeText": "1번부터 100번까지 원하는 행운의 번호를 선택하고 등록해 주세요!",
    "guideText": "학번과 이름을 입력한 뒤, 아직 선택되지 않은 번호 중 하나를 골라 등록 버튼을 눌러주세요.",
    "formSectionTitle": "참가자 정보 입력",
    "boardSectionTitle": "번호 선택 현황",
    "resultSectionTitle": "실시간 추첨 결과",
    "studentIdLabel": "학번",
    "studentIdPlaceholder": "예: 20315",
    "nameLabel": "이름",
    "namePlaceholder": "예: 홍길동",
    "submitButtonText": "행운 번호 등록하기",
    "bgColor": "#f8fafc",
    "cardBgColor": "#ffffff",
    "textColor": "#0f172a",
    "primaryColor": "#4f46e5",
    "accentColor": "#f59e0b",
    "minNumber": 1,
    "maxNumber": 100,
    "registrationOpen": true,
    "allowDuplicateStudent": false,
    "allowRepeatDraw": false,
    "drawFromRegisteredOnly": true,
    "showResultScreen": true,
    "drawState": {
      "status": "idle",
      "currentNumber": null,
      "round": 0,
      "updatedAt": null
    }
  }'::jsonb
)
on conflict (id) do nothing;

-- 6. 관리자 권한 확인 함수
-- admin_users 테이블이 비어있으면 인증된(authenticated) 모든 사용자를 관리자로 간주하고,
-- admin_users에 이메일이 등록되어 있으면 해당 이메일만 관리자로 허용합니다.
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select
    auth.role() = 'authenticated'
    and (
      not exists (select 1 from public.admin_users)
      or exists (
        select 1 from public.admin_users
        where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      )
    );
$$;

-- 7. Row Level Security (RLS) 활성화
alter table public.admin_users enable row level security;
alter table public.participants enable row level security;
alter table public.app_settings enable row level security;
alter table public.draws enable row level security;

-- 기존 정책 초기화 (재실행 안전)
drop policy if exists "admin_users_admin_only" on public.admin_users;
drop policy if exists "participants_admin_select" on public.participants;
drop policy if exists "participants_admin_insert" on public.participants;
drop policy if exists "participants_admin_update" on public.participants;
drop policy if exists "participants_admin_delete" on public.participants;
drop policy if exists "app_settings_public_select" on public.app_settings;
drop policy if exists "app_settings_admin_insert" on public.app_settings;
drop policy if exists "app_settings_admin_update" on public.app_settings;
drop policy if exists "draws_public_select" on public.draws;
drop policy if exists "draws_admin_insert" on public.draws;
drop policy if exists "draws_admin_update" on public.draws;
drop policy if exists "draws_admin_delete" on public.draws;

-- admin_users 정책: 관리자만 조회/수정
create policy "admin_users_admin_only" on public.admin_users
  for all using (public.is_admin()) with check (public.is_admin());

-- participants 정책: 개인정보 보호! 관리자만 조회/추가/수정/삭제 가능
-- 일반 참가자(anon)는 직접 SELECT 불가 (RPC를 통해서만 번호 목록 조회 및 등록)
create policy "participants_admin_select" on public.participants
  for select using (public.is_admin());

create policy "participants_admin_insert" on public.participants
  for insert with check (public.is_admin());

create policy "participants_admin_update" on public.participants
  for update using (public.is_admin()) with check (public.is_admin());

create policy "participants_admin_delete" on public.participants
  for delete using (public.is_admin());

-- app_settings 정책: 누구나 설정 조회 가능, 관리자만 수정 가능
create policy "app_settings_public_select" on public.app_settings
  for select using (true);

create policy "app_settings_admin_insert" on public.app_settings
  for insert with check (public.is_admin());

create policy "app_settings_admin_update" on public.app_settings
  for update using (public.is_admin()) with check (public.is_admin());

-- draws 정책: 당첨 번호만 저장되므로 누구나 조회 가능, 관리자만 생성/수정/삭제
create policy "draws_public_select" on public.draws
  for select using (true);

create policy "draws_admin_insert" on public.draws
  for insert with check (public.is_admin());

create policy "draws_admin_update" on public.draws
  for update using (public.is_admin()) with check (public.is_admin());

create policy "draws_admin_delete" on public.draws
  for delete using (public.is_admin());

-- ============================================================
-- 8. 안전한 서버 측 RPC 함수들
-- ============================================================

-- 8-1. 선택된 번호만 공개 조회 (학번/이름 등 개인정보 절대 미포함)
create or replace function public.get_taken_numbers()
returns integer[]
language sql
security definer
stable
set search_path = public
as $$
  select coalesce(array_agg(number order by number), '{}'::integer[])
  from public.participants;
$$;

-- 8-2. 참가자 등록 RPC (번호 범위/중복/모집상태 서버 검증 후 등록)
create or replace function public.register_participant(
  p_student_id text,
  p_name text,
  p_number integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_settings jsonb;
  v_min integer;
  v_max integer;
  v_reg_open boolean;
  v_allow_dup_student boolean;
  v_clean_student_id text;
  v_clean_name text;
begin
  v_clean_student_id := btrim(coalesce(p_student_id, ''));
  v_clean_name := btrim(coalesce(p_name, ''));

  if v_clean_student_id = '' or v_clean_name = '' then
    return jsonb_build_object('success', false, 'message', '학번과 이름을 모두 입력해 주세요.');
  end if;

  if length(v_clean_student_id) > 30 or length(v_clean_name) > 30 then
    return jsonb_build_object('success', false, 'message', '입력 길이가 너무 깁니다.');
  end if;

  select settings into v_settings from public.app_settings where id = 1;
  v_min := coalesce((v_settings ->> 'minNumber')::integer, 1);
  v_max := coalesce((v_settings ->> 'maxNumber')::integer, 100);
  v_reg_open := coalesce((v_settings ->> 'registrationOpen')::boolean, true);
  v_allow_dup_student := coalesce((v_settings ->> 'allowDuplicateStudent')::boolean, false);

  if not v_reg_open then
    return jsonb_build_object('success', false, 'message', '현재 참가 등록이 마감되었습니다.');
  end if;

  if p_number is null or p_number < v_min or p_number > v_max then
    return jsonb_build_object('success', false, 'message', format('%s번부터 %s번 사이의 번호를 선택해 주세요.', v_min, v_max));
  end if;

  if exists (select 1 from public.participants where number = p_number) then
    return jsonb_build_object('success', false, 'message', format('%s번은 이미 다른 참가자가 선택했습니다.', p_number));
  end if;

  if not v_allow_dup_student and exists (select 1 from public.participants where student_id = v_clean_student_id) then
    return jsonb_build_object('success', false, 'message', '이미 등록된 학번입니다. 수정이 필요하면 관리자에게 문의하세요.');
  end if;

  insert into public.participants (student_id, name, number)
  values (v_clean_student_id, v_clean_name, p_number);

  return jsonb_build_object(
    'success', true,
    'number', p_number,
    'message', format('%s번 등록이 완료되었습니다!', p_number)
  );
exception
  when unique_violation then
    return jsonb_build_object('success', false, 'message', '이미 선택된 번호입니다. 다른 번호를 선택해 주세요.');
end;
$$;

-- 8-3. 서버 측 안전 무작위 추첨 RPC (관리자 전용)
create or replace function public.perform_draw()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_settings jsonb;
  v_min integer;
  v_max integer;
  v_allow_repeat boolean;
  v_registered_only boolean;
  v_picked integer;
  v_round integer;
  v_draw_id uuid;
begin
  if not public.is_admin() then
    return jsonb_build_object('success', false, 'message', '관리자 권한이 필요합니다.');
  end if;

  select settings into v_settings from public.app_settings where id = 1;
  v_min := coalesce((v_settings ->> 'minNumber')::integer, 1);
  v_max := coalesce((v_settings ->> 'maxNumber')::integer, 100);
  v_allow_repeat := coalesce((v_settings ->> 'allowRepeatDraw')::boolean, false);
  v_registered_only := coalesce((v_settings ->> 'drawFromRegisteredOnly')::boolean, true);

  if v_registered_only then
    select p.number into v_picked
    from public.participants p
    where p.number between v_min and v_max
      and (
        v_allow_repeat
        or not exists (
          select 1 from public.draws d
          where d.drawn_number = p.number and d.status = 'completed'
        )
      )
    order by random()
    limit 1;
  else
    select g.num into v_picked
    from generate_series(v_min, v_max) as g(num)
    where (
      v_allow_repeat
      or not exists (
        select 1 from public.draws d
        where d.drawn_number = g.num and d.status = 'completed'
      )
    )
    order by random()
    limit 1;
  end if;

  if v_picked is null then
    return jsonb_build_object('success', false, 'message', '추첨 가능한 번호가 없습니다. 참가자 또는 중복 추첨 설정을 확인해 주세요.');
  end if;

  select coalesce(max(round), 0) + 1 into v_round
  from public.draws
  where status = 'completed';

  insert into public.draws (round, drawn_number, status)
  values (v_round, v_picked, 'completed')
  returning id into v_draw_id;

  -- 실시간 화면 동기화를 위해 app_settings의 drawState 업데이트
  update public.app_settings
  set
    settings = jsonb_set(
      coalesce(settings, '{}'::jsonb),
      '{drawState}',
      jsonb_build_object(
        'status', 'drawing',
        'currentNumber', v_picked,
        'round', v_round,
        'drawId', v_draw_id,
        'updatedAt', now()
      )
    ),
    updated_at = now()
  where id = 1;

  return jsonb_build_object(
    'success', true,
    'drawId', v_draw_id,
    'round', v_round,
    'drawnNumber', v_picked
  );
end;
$$;

-- 8-4. 추첨 중단/대기 상태로 전환 RPC (관리자 전용)
create or replace function public.stop_draw()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    return jsonb_build_object('success', false, 'message', '관리자 권한이 필요합니다.');
  end if;

  update public.app_settings
  set
    settings = jsonb_set(
      coalesce(settings, '{}'::jsonb),
      '{drawState}',
      jsonb_build_object(
        'status', 'idle',
        'currentNumber', null,
        'round', coalesce((settings -> 'drawState' ->> 'round')::integer, 0),
        'updatedAt', now()
      )
    ),
    updated_at = now()
  where id = 1;

  return jsonb_build_object('success', true);
end;
$$;

-- 9. Realtime 구독 활성화 (participants, app_settings, draws)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'app_settings'
  ) then
    alter publication supabase_realtime add table public.app_settings;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'draws'
  ) then
    alter publication supabase_realtime add table public.draws;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'participants'
  ) then
    alter publication supabase_realtime add table public.participants;
  end if;
end $$;
