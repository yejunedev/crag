-- Prouda 등반 게임: scores, falls 권한 설정
-- Supabase 대시보드 > SQL Editor 에 전체를 붙여넣고 실행한다. 여러 번 실행해도 된다.
-- 기존 기록은 지우지 않는다. 다시 실행했다면 account_setup.sql도 이어서 다시 실행한다.

begin;

-- 1. 기록 ------------------------------------------------------------------

-- 앱은 nickname, max_height, clear_time_sec만 보낸다.
-- 정상에 오르지 못한 기록은 clear_time_sec이 비어 있다.
alter table public.scores
  alter column id set default gen_random_uuid(),
  alter column created_at set default now(),
  alter column clear_time_sec drop not null;

create index if not exists scores_height_idx on public.scores (max_height desc, created_at);
create index if not exists scores_clear_idx on public.scores (clear_time_sec, created_at)
  where clear_time_sec is not null;

-- 올린 기록을 고치거나 지울 수 없게 조회와 추가만 허용한다.
revoke all on public.scores from anon, authenticated;
grant select (nickname, max_height, clear_time_sec, created_at)
  on public.scores to anon, authenticated;
grant insert (nickname, max_height, clear_time_sec) on public.scores to anon, authenticated;

alter table public.scores enable row level security;

drop policy if exists "climb_scores_read" on public.scores;
create policy "climb_scores_read" on public.scores
  for select to anon, authenticated using (true);

drop policy if exists "climb_scores_insert" on public.scores;
create policy "climb_scores_insert" on public.scores
  for insert to anon, authenticated with check (true);

-- restrictive 정책은 다른 정책이 있어도 반드시 통과해야 한다.
-- 닉네임은 앱이 만드는 '형용사 명사 숫자' 형식만 받는다.
drop policy if exists "climb_scores_valid" on public.scores;
create policy "climb_scores_valid" on public.scores
  as restrictive for insert to anon, authenticated
  with check (
    nickname ~ '^[가-힣]{2,6} [가-힣]{2,6} [0-9]{3}$'
    and max_height between 1 and 100
    and (
      clear_time_sec is null
      or (max_height = 100 and clear_time_sec >= 15)
    )
  );

-- 2. 추락 ------------------------------------------------------------------

-- x_pos: 맵 가로 위치(0~400), height: 떨어지기 시작한 높이(m)
create table if not exists public.falls (
  id uuid primary key default gen_random_uuid(),
  x_pos real not null,
  height integer not null,
  created_at timestamptz not null default now()
);

alter table public.falls
  alter column id set default gen_random_uuid(),
  alter column created_at set default now();

create index if not exists falls_height_idx on public.falls (height);

revoke all on public.falls from anon, authenticated;
grant select (x_pos, height) on public.falls to anon, authenticated;
grant insert (x_pos, height) on public.falls to anon, authenticated;

alter table public.falls enable row level security;

drop policy if exists "climb_falls_read" on public.falls;
create policy "climb_falls_read" on public.falls
  for select to anon, authenticated using (true);

drop policy if exists "climb_falls_insert" on public.falls;
create policy "climb_falls_insert" on public.falls
  for insert to anon, authenticated with check (true);

drop policy if exists "climb_falls_valid" on public.falls;
create policy "climb_falls_valid" on public.falls
  as restrictive for insert to anon, authenticated
  with check (x_pos between 0 and 400 and height between 8 and 100);

-- 발판마다 높이가 달라 높이로 묶으면 발판별 추락 횟수가 된다.
create or replace view public.fall_spots
  with (security_invoker = true) as
  select height, count(*)::integer as count
  from public.falls
  group by height;

revoke all on public.fall_spots from anon, authenticated;
grant select on public.fall_spots to anon, authenticated;

commit;

-- 새 테이블이 API에 바로 보이게 한다.
notify pgrst, 'reload schema';
