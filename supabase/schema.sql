-- =====================================================================
-- 행특 도우미 — 테이블 + RLS
-- Supabase 대시보드 > SQL Editor 에 붙여 넣고 실행
-- =====================================================================

-- 1. 카테고리 (owner_id 가 null 이면 모든 교사에게 보이는 기본 카테고리)
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid references auth.users(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 30),
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now()
);

-- 2. 키워드 (카테고리 1 : N 키워드). sentences = 문장 템플릿 1~5개
create table public.keywords (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid not null references public.categories(id) on delete cascade,
  owner_id     uuid references auth.users(id) on delete cascade,
  label        text not null check (char_length(label) between 1 and 20),
  sort_order   int  not null default 0,                                         -- 카테고리 안에서의 표시 순서
  sentences    text[] not null check (array_length(sentences, 1) between 1 and 5),
  created_at   timestamptz not null default now()
);

-- 3. 학생 (교사 1 : N 학생). 실명 컬럼 없음: 반 + 번호 + 가명
create table public.students (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  class_label  text not null check (char_length(class_label) between 1 and 20), -- 예: 2026 3-2
  number       int  not null check (number between 1 and 60),
  alias        text not null check (char_length(alias) between 1 and 10),       -- 가명 또는 이니셜
  created_at   timestamptz not null default now(),
  unique (owner_id, class_label, number)
);

-- 4. 행특 기록 (학생 1 : N 기록, 수정 이력처럼 여러 개 가능)
create table public.records (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  student_id  uuid not null references public.students(id) on delete cascade,
  content     text not null check (char_length(content) between 1 and 1000)
                    check (position('○○' in content) = 0),                       -- ○○ 자리표시가 남으면 저장 거절
  char_limit  int  not null default 500 check (char_limit in (300, 500)),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 5. 기록에 사용한 키워드 (기록 N : M 키워드)
create table public.record_keywords (
  record_id   uuid not null references public.records(id)  on delete cascade,
  keyword_id  uuid not null references public.keywords(id) on delete cascade,
  primary key (record_id, keyword_id)
);

create index on public.keywords (category_id, sort_order);
create index on public.students (owner_id);
create index on public.records (student_id);
create index on public.record_keywords (keyword_id);

-- updated_at 자동 갱신
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger records_touch before update on public.records
for each row execute function public.touch_updated_at();

-- =====================================================================
-- RLS: 모든 테이블에서 켜고, "기본 데이터는 읽기만 / 내 데이터만 쓰기"
-- =====================================================================
alter table public.categories      enable row level security;
alter table public.keywords        enable row level security;
alter table public.students        enable row level security;
alter table public.records         enable row level security;
alter table public.record_keywords enable row level security;

-- categories
create policy "카테고리 읽기: 기본 + 내 것" on public.categories
  for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));
create policy "카테고리 쓰기: 내 것만" on public.categories
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- keywords
create policy "키워드 읽기: 기본 + 내 것" on public.keywords
  for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));
create policy "키워드 쓰기: 내 것만, 볼 수 있는 카테고리에만" on public.keywords
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.categories c
      where c.id = category_id
        and (c.owner_id is null or c.owner_id = (select auth.uid()))
    )
  );

-- students
create policy "학생: 내 학생만" on public.students
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- records: 내 기록이면서, 연결된 학생도 내 학생이어야 함
create policy "기록: 내 기록만" on public.records
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.students s
      where s.id = student_id and s.owner_id = (select auth.uid())
    )
  );

-- record_keywords: 부모 기록의 주인만, 연결할 키워드는 볼 수 있는 것(기본 + 내 것)만
create policy "기록-키워드: 내 기록에 연결된 것만" on public.record_keywords
  for all to authenticated
  using (exists (
    select 1 from public.records r
    where r.id = record_id and r.owner_id = (select auth.uid())
  ))
  with check (
    exists (
      select 1 from public.records r
      where r.id = record_id and r.owner_id = (select auth.uid())
    )
    and exists (
      select 1 from public.keywords k
      where k.id = keyword_id
        and (k.owner_id is null or k.owner_id = (select auth.uid()))
    )
  );

-- =====================================================================
-- 테이블 권한 (12/6 Supabase SQL Editor에서 직접 실행한 내용을 기록)
-- RLS 정책은 "어떤 행"을 읽고 쓸 수 있는지만 정한다. 그 전에 authenticated 역할이
-- 스키마와 테이블 자체에 접근할 권한(grant)이 있어야 정책까지 도달한다.
-- 권한이 없으면 로그인한 교사도 "permission denied" 오류를 받는다.
-- 이 블록은 anon(비로그인)에 권한을 주지 않는다. 위 정책이 모두 `to authenticated`라
-- anon에 맞는 정책이 없으므로 RLS가 모든 행을 막는다.
-- 'on all tables'는 실행 시점에 있는 테이블에만 적용된다. 새 테이블을 만들면
-- 같은 SQL에서 RLS·정책과 함께 grant도 추가한다.
-- =====================================================================
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
