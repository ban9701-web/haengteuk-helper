-- =====================================================================
-- 행특 작성 기능용 변경 (이미 schema.sql·seed.sql 을 실행한 DB용, 1회만 실행)
-- 1) keywords.sort_order  2) records.char_limit 기본 500
-- 3) records.content 에 ○○ 금지 제약  4) record_keywords 정책: 볼 수 있는 키워드만 연결
-- 새로 만드는 DB는 schema.sql·seed.sql 에 이미 들어 있으므로 실행하지 않는다.
-- =====================================================================

alter table public.keywords
  add column if not exists sort_order int not null default 0;

drop index if exists public.keywords_category_id_idx;
create index if not exists keywords_category_id_sort_order_idx
  on public.keywords (category_id, sort_order);

-- 기본 키워드(owner_id is null)의 카테고리 안 순서
update public.keywords k
set sort_order = v.ord
from (values
  ('학습 태도', '성실함', 1), ('학습 태도', '집중력', 2),
  ('학습 태도', '탐구심', 3), ('학습 태도', '자기주도성', 4),
  ('책임감·규칙', '책임감', 1), ('책임감·규칙', '규칙 준수', 2),
  ('책임감·규칙', '정리정돈', 3),
  ('배려·협력', '배려심', 1), ('배려·협력', '협력', 2), ('배려·협력', '경청', 3),
  ('교우 관계', '친화력', 1), ('교우 관계', '갈등 해결', 2), ('교우 관계', '포용', 3),
  ('리더십·참여', '리더십', 1), ('리더십·참여', '적극성', 2), ('리더십·참여', '봉사', 3),
  ('성장·변화', '끈기', 1), ('성장·변화', '긍정적 태도', 2), ('성장·변화', '감정 조절', 3)
) as v(cat, label, ord)
join public.categories c on c.name = v.cat and c.owner_id is null
where k.category_id = c.id and k.label = v.label and k.owner_id is null;

-- 글자수 제한 기본값을 화면 기본값(500)과 맞춘다. (API는 항상 값을 보내므로 동작에는 영향 없음)
alter table public.records alter column char_limit set default 500;

-- ○○ 자리표시가 남은 내용은 DB에서도 거절한다. (API의 zod 검증과 이중 방어)
alter table public.records
  drop constraint if exists records_content_no_placeholder;
alter table public.records
  add constraint records_content_no_placeholder
  check (position('○○' in content) = 0);

-- record_keywords: 연결할 키워드도 볼 수 있는 것(기본 + 내 것)이어야 한다.
drop policy if exists "기록-키워드: 내 기록에 연결된 것만" on public.record_keywords;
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
