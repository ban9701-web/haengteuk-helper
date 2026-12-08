-- 카테고리: 배려·협력 / 키워드: 공감, 나눔
-- 기존 키워드(배려심 1, 협력 2, 경청 3) 뒤에 이어서 표시되도록 sort_order 4, 5.
-- 같은 이름의 기본 키워드가 이미 있으면 넣지 않는다(두 번 실행해도 중복 없음).

insert into public.keywords (category_id, label, sort_order, sentences)
select c.id, '공감', 4, array[
  '친구의 기쁨과 속상함을 자기 일처럼 여기며 따뜻한 말로 위로하고 축하함.',
  '○○ 상황에서 속상해하는 친구의 표정을 살피고 먼저 다가가 이야기를 들어 줌.',
  '이야기 속 인물의 처지를 헤아려 그 마음을 자신의 말로 표현함.'
] from public.categories c
where c.name = '배려·협력' and c.owner_id is null
  and not exists (
    select 1 from public.keywords k
    where k.category_id = c.id and k.label = '공감' and k.owner_id is null
  );

insert into public.keywords (category_id, label, sort_order, sentences)
select c.id, '나눔', 5, array[
  '자신의 학용품을 필요한 친구에게 기꺼이 빌려주고 함께 사용함.',
  '○○ 활동에서 자신이 알게 된 방법을 친구들에게 차근차근 알려 주며 함께 해결함.',
  '학교의 공용 물건을 혼자 차지하지 않고 순서를 정해 친구들과 나누어 씀.'
] from public.categories c
where c.name = '배려·협력' and c.owner_id is null
  and not exists (
    select 1 from public.keywords k
    where k.category_id = c.id and k.label = '나눔' and k.owner_id is null
  );
