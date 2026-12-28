-- CRAG 로그인과 랭킹: 계정별 이름, 계정 기록, 랭킹 조회
-- game_setup.sql을 실행한 뒤 Supabase 대시보드 > SQL Editor 에 전체를 붙여넣고 실행한다.
-- 여러 번 실행해도 되고 기존 기록은 지우지 않는다. game_setup.sql을 다시 실행했다면 이 파일도 다시 실행한다.

begin;

-- 1. 계정 이름 --------------------------------------------------------------

-- 로그인 정보는 auth.users에만 있고 여기에는 공개되는 이름만 둔다.
-- 이름에 띄어쓰기를 허용하지 않아 손님 이름('수줍은 수달 482')과 겹치지 않는다.
create table if not exists public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  nickname text not null,
  created_at timestamptz not null default now()
);

alter table public.profiles drop constraint if exists profiles_nickname_valid;
alter table public.profiles add constraint profiles_nickname_valid check (
  nickname ~ '^[가-힣A-Za-z0-9]{2,10}$'
  and nickname !~* '(시발|씨발|병신|지랄|개새끼|새끼|좆|보지|자지|섹스|느금|fuck|shit|bitch|sex|운영자|관리자|admin)'
);
create unique index if not exists profiles_nickname_idx on public.profiles (lower(nickname));

revoke all on public.profiles from anon, authenticated;
grant select (user_id, nickname) on public.profiles to authenticated;
grant insert (nickname), update (nickname) on public.profiles to authenticated;

alter table public.profiles enable row level security;

drop policy if exists "profiles_own_read" on public.profiles;
create policy "profiles_own_read" on public.profiles
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "profiles_own_insert" on public.profiles;
create policy "profiles_own_insert" on public.profiles
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "profiles_own_update" on public.profiles;
create policy "profiles_own_update" on public.profiles
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 가입하기 전에 이름이 비어 있는지 알려준다.
create or replace function public.nickname_taken(name text) returns boolean
  language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles where lower(nickname) = lower(name));
$$;

-- 2. 계정 기록 --------------------------------------------------------------

-- 손님 기록은 user_id가 비어 있다. 계정을 지우면 그 계정의 기록도 지워진다.
alter table public.scores
  add column if not exists user_id uuid references auth.users (id) on delete cascade;
create index if not exists scores_user_idx on public.scores (user_id);

-- 앱이 보낸 값 대신 로그인 정보로 주인과 이름을 정해 남의 이름으로 올릴 수 없게 한다.
create or replace function public.set_score_owner() returns trigger
  language plpgsql security definer set search_path = ''
as $$
begin
  new.user_id := auth.uid();
  if new.user_id is not null then
    select p.nickname into new.nickname from public.profiles p where p.user_id = new.user_id;
    if not found then
      raise exception 'nickname required';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists set_score_owner on public.scores;
create trigger set_score_owner before insert on public.scores
  for each row execute function public.set_score_owner();

drop policy if exists "climb_scores_valid" on public.scores;
create policy "climb_scores_valid" on public.scores
  as restrictive for insert to anon, authenticated
  with check (
    (user_id is not null or nickname ~ '^[가-힣]{2,6} [가-힣]{2,6} [0-9]{3}$')
    and max_height between 1 and 100
    and (
      clear_time_sec is null
      or (max_height = 100 and clear_time_sec >= 15)
    )
  );

-- 3. 랭킹 -------------------------------------------------------------------

-- 사람마다 가장 좋은 기록 하나로 순위를 매겨 100위까지, 그 밖이라도 내 순위는 함께 돌려준다.
-- kind: 'fastest' 최단 클리어(초) / 'highest' 최고 높이(m)
create or replace function public.ranking(kind text, guest_name text default null)
  returns table (place integer, nickname text, member boolean, value integer, achieved_at timestamptz, is_me boolean)
  language sql stable security definer set search_path = ''
as $$
  with runs as (
    select
      coalesce(s.user_id::text, s.nickname) as player,
      s.user_id,
      s.nickname,
      case when kind = 'fastest' then s.clear_time_sec else s.max_height end::integer as value,
      s.created_at
    from public.scores s
  ),
  best as (
    select distinct on (player) *
    from runs
    where runs.value is not null
    order by player, case when kind = 'fastest' then runs.value else -runs.value end, created_at
  ),
  placed as (
    select
      row_number() over (
        order by case when kind = 'fastest' then b.value else -b.value end, b.created_at
      )::integer as place,
      coalesce(p.nickname, b.nickname) as nickname,
      b.user_id is not null as member,
      b.value,
      b.created_at as achieved_at,
      case
        when auth.uid() is null then b.user_id is null and b.nickname = guest_name
        else b.user_id is not distinct from auth.uid()
      end as is_me
    from best b
    left join public.profiles p on p.user_id = b.user_id
  )
  select * from placed where placed.place <= 100 or placed.is_me order by placed.place;
$$;

-- 4. 계정 삭제 --------------------------------------------------------------

create or replace function public.delete_my_account() returns void
  language sql security definer set search_path = ''
as $$
  delete from auth.users where id = auth.uid();
$$;

revoke all on function public.nickname_taken(text) from public, anon, authenticated;
revoke all on function public.set_score_owner() from public, anon, authenticated;
revoke all on function public.ranking(text, text) from public, anon, authenticated;
revoke all on function public.delete_my_account() from public, anon, authenticated;
grant execute on function public.nickname_taken(text) to anon, authenticated;
grant execute on function public.ranking(text, text) to anon, authenticated;
grant execute on function public.delete_my_account() to authenticated;

commit;

-- 새 테이블과 함수가 API에 바로 보이게 한다.
notify pgrst, 'reload schema';
