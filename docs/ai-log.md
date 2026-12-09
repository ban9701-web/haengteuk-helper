# AI 활용 기록 — 행특 도우미

> 답안지 6장과 같은 순서로 정리합니다. 작업하면서 **그날그날** 채우세요.
> 프롬프트 원문은 훅이 `docs/ai-log/prompts.md`에, 훅이 저장을 막은 기록은 `docs/ai-log/hook-events.md`에 자동으로 쌓입니다.
> 처음 시작 파일(CLAUDE.md, .claude 폴더, schema.sql 초안)은 Claude 채팅으로 만든 뒤 직접 검토·수정했다는 점도 여기에 밝히세요.

## 1. 사용한 AI 기능 (답안지 6-1)

| 기능 | 파일 | 이 프로젝트에서 맡은 역할 |
|---|---|---|
| CLAUDE.md | [CLAUDE.md](../CLAUDE.md) | |
| 스킬 | [.claude/skills/trait-sentences/SKILL.md](../.claude/skills/trait-sentences/SKILL.md) | |
| 서브에이전트 | [.claude/agents/reviewer.md](../.claude/agents/reviewer.md) | |
| 훅 | [.claude/settings.json](../.claude/settings.json), [.claude/hooks/](../.claude/hooks/) | |

## 2. 선택 이유와 쓰지 않은 기능 (답안지 6-2)

학생 정보를 다루고 생기부 문체 규칙이 많아 CLAUDE.md에 규칙을 고정했다. 키워드 문장 추가는 반복 작업이라 스킬로, 보안·개인정보 검토는 읽기 전용 리뷰어 에이전트로 나눴다. 키 노출 방지와 프롬프트 기록은 잊기 쉬워 훅으로 자동화했다. 플러그인·멀티에이전트는 혼자 쓰는 작은 앱이라 쓰지 않았다.
시작 파일(CLAUDE.md, .claude 설정, DB SQL)과 답안지 초안은 Claude 채팅의 도움을 받아 만들고 직접 검토·수정했다.

## 3. 작업 일지 (날짜별, 짧게)
26.12.02. 시작 키트는 Claude 채팅으로 만들었고, CLAUDE.md의 글자수 기본값을 400bytes로 고쳤다
12/3 — Supabase 설정
- 한 일: schema.sql, seed.sql 실행으로 테이블 5개·RLS 생성, 기본 키워드 19개 입력
- 확인: Table Editor에서 Role을 anon으로 바꾸니 키워드 0줄 → RLS 동작 확인 ([캡처](images/docs-images-rls-policies.png))
- 결정: 테스트 편의를 위해 Confirm email 끔
12/6
12/6 Vercel 최초 배포(https://haengteuk-helper-two.vercel.app)
12/6 로그인 계획 단계에서 Claude Code가 Next 16의 middleware → proxy 변경을 찾아 반영함. 폴더 구조 밖 파일 3개는 내가 승인하고 CLAUDE.md에 추가하도록 지시함.
12/8 Date.now() 오류: Next 16 Cache Components 때문에 머리말의 로그인 확인이 미리 렌더링되며 생긴 문제. AI가 공식 문서를 찾아 원인을 설명했고, 두 가지 해결책 중 로그아웃 후 버튼이 남는 위험이 있는 캐시 방식은 빼고 connection() 방식으로 고침.
12/8 — 스킬 사용
- /trait-sentences 배려·협력 공감, 나눔 → 문장 템플릿과 seed SQL 생성
- 내가 고친 것: ('교실의'->'학교의'로 변경)
- Supabase SQL Editor에서 실행, 행특 작성 화면에 새 키워드가 나오는지 확인

## 4. 잘된 사례 (답안지 6-3)
로그인 기능을 '계획 먼저 보여줘'와 함께 요청하자, Claude Code가 Next.js 16에서 middleware가 proxy로 바뀐 것을 스스로 찾아 계획에 반영했다. 폴더 구조 밖 파일 3개는 내가 검토해 승인하고 CLAUDE.md에도 추가하게 했다.

## 5. 기대와 달랐던 사례 (답안지 6-3-2)
학생 목록 조회와 추가가 모두 500 오류가 났다. 원인은 AI가 만든 schema.sql에 로그인 사용자(authenticated)의 테이블 권한(GRANT)이 빠진 것이었다. RLS는 그대로 두고 권한만 추가했다.
schema.sql에도 GRANT 두 줄을 반영함.

## 6. AI 결과를 직접 검토·수정한 사례 (답안지 6-3-3)
- AI가 만든 것: 스킬(/trait-sentences)이 만든 '공감·나눔' 키워드 문장, 리뷰어가 낸 지적 4건
- 내가 발견한 문제: 문장 중 '교실의 공용 물건'이 우리 학교 상황과 맞지 않음. 리뷰어 지적 중 404/400 건은 정보 노출이 없어 고칠 필요가 없다고 판단
- 고친 내용: '교실의'→'학교의'로 직접 수정 후 DB에 반영. 리뷰어 지적 3건은 반영, 1건은 이유를 적고 보류
- 커밋 링크: https://github.com/ban9701-web/haengteuk-helper/commit/7209b17
스킬 문장 '교실의'→'학교의' 수정, 리뷰어 지적 3건 반영·1건 보류

## 7. 느낀 점과 다음에 달리 할 점 (답안지 6-4, 5줄 내외)
규칙을 CLAUDE.md에 적어 두니 새 대화에서도 같은 기준이 지켜져 편했다. 하지만 '진행해줘'처럼 짧게 지시하면 계획 없이 코드를 먼저 쓰거나 권한 같은 설정을 빠뜨려, 직접 실행해 확인하는 과정이 꼭 필요했다. 다음에는 매번 계획을 먼저 받고, 기능마다 바로 리뷰어 검토와 기록을 하겠다. 마지막으로 리뷰어 지적도 전부 받아들이지 않고 필요한 것만 골랐다.

---
12/8 행특 작성 기능(문장 생성·기록 저장·작성 화면) — Claude Code 기록
- 막힌 일: `next build`가 `/students/[id]`에서 실패. cacheComponents 켜진 상태에서 `useParams()`는 Suspense 경계가 필요함 → `students/[id]/loading.tsx` 추가로 해결.
- 계획 단계에서 발견: keywords에 sort_order 없음, CLAUDE.md "기본 400"이 DB 제약(300/500)과 모순 → 승인 받아 sort_order 추가, 기본 500으로 통일.
- reviewer 지적으로 고친 것: 저장·수정의 다단계 쓰기 실패 처리(되돌리기 결과 확인, 부분 성공 안내), record_keywords RLS에 '볼 수 있는 키워드만' 조건 추가, DB에 ○○ 금지 check 추가, 본문이 객체가 아닐 때 영어 오류 문구 노출 수정.
