-- Prouda: 익명(anon) 키로 앱이 동작하는 데 필요한 권한 설정
-- Supabase 대시보드 > SQL Editor 에 전체를 붙여넣고 실행한다. 여러 번 실행해도 된다.
-- 기존 테이블의 글과 RPC 함수 본문은 바꾸지 않는다.

begin;

alter table public.posts add column if not exists image_url text;

-- 앱은 content, category, nickname, image_url만 보내고 나머지는 기본값에 맡긴다.
alter table public.posts
  alter column id set default gen_random_uuid(),
  alter column likes_count set default 0,
  alter column reports_count set default 0,
  alter column is_hidden set default false,
  alter column created_at set default now();

-- 좋아요 수나 숨김 여부를 클라이언트가 직접 고칠 수 없게 컬럼 단위로만 허용한다.
revoke all on public.posts from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select (id, content, category, nickname, likes_count, image_url, is_hidden, created_at)
  on public.posts to anon, authenticated;
grant insert (content, category, nickname, image_url) on public.posts to anon, authenticated;

alter table public.posts enable row level security;

drop policy if exists "prouda_read_visible" on public.posts;
create policy "prouda_read_visible" on public.posts
  for select to anon, authenticated
  using (is_hidden = false);

drop policy if exists "prouda_insert_valid" on public.posts;
create policy "prouda_insert_valid" on public.posts
  for insert to anon, authenticated
  with check (
    char_length(btrim(content)) between 1 and 200
    and category in ('공부/코딩', '운동', '소비', '인간관계', '일상')
    and char_length(btrim(nickname)) between 1 and 20
    and (image_url is null or image_url like
      'https://jkjesghymmqanvfcdqjs.supabase.co/storage/v1/object/public/post-images/%')
  );

-- 일반(permissive) 정책은 하나만 통과해도 허용되므로, 예전에 만든 느슨한 정책이 있으면
-- 위 검사가 무력해진다. restrictive 정책은 다른 정책과 상관없이 반드시 통과해야 한다.
drop policy if exists "prouda_read_visible_required" on public.posts;
create policy "prouda_read_visible_required" on public.posts
  as restrictive for select to anon, authenticated
  using (is_hidden = false);

drop policy if exists "prouda_insert_valid_required" on public.posts;
create policy "prouda_insert_valid_required" on public.posts
  as restrictive for insert to anon, authenticated
  with check (
    char_length(btrim(content)) between 1 and 200
    and category in ('공부/코딩', '운동', '소비', '인간관계', '일상')
    and char_length(btrim(nickname)) between 1 and 20
    and (image_url is null or image_url like
      'https://jkjesghymmqanvfcdqjs.supabase.co/storage/v1/object/public/post-images/%')
  );

-- 앱은 줄인 사진만 올리므로, 앱을 거치지 않은 큰 파일이나 다른 형식을 버킷에서 막는다.
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/webp', 'image/jpeg']
where id = 'post-images';

-- 테이블 수정 권한이 없는 anon도 이 두 함수를 통해서만 숫자를 올릴 수 있게 한다.
alter function public.increment_likes(uuid) security definer set search_path = public;
alter function public.report_post(uuid) security definer set search_path = public;
grant execute on function public.increment_likes(uuid), public.report_post(uuid)
  to anon, authenticated;

commit;

-- 결과 확인용: report_post 정의에 "신고 3~5회 누적 시 is_hidden = true" 처리가 있는지 본다.
select p.proname, p.prosecdef as security_definer, pg_get_functiondef(p.oid) as definition
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('increment_likes', 'report_post');
