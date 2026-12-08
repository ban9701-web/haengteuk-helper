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

### CLAUDE.md를 고른 이유 (3~5줄)
-

### 스킬을 고른 이유 (3~5줄)
-

### 서브에이전트를 고른 이유 (3~5줄)
-

### 훅을 고른 이유 (3~5줄)
-

### 쓰지 않은 기능
- 플러그인:
- 멀티에이전트:

## 3. 작업 일지 (날짜별, 짧게)
26.12.02. 시작 키트는 Claude 채팅으로 만들었고, CLAUDE.md의 글자수 기본값을 400bytes로 고쳤다
12/3 — Supabase 설정
- 한 일: schema.sql, seed.sql 실행으로 테이블 5개·RLS 생성, 기본 키워드 19개 입력
- 확인: Table Editor에서 Role을 anon으로 바꾸니 키워드 0줄 → RLS 동작 확인 (images/rls-anon.png)
- 결정: 테스트 편의를 위해 Confirm email 끔
12/6
docs/ai-log.md 작업 일지에 "12/6 Vercel 최초 배포"
12/6 로그인 계획 단계에서 Claude Code가 Next 16의 middleware → proxy 변경을 찾아 반영함. 폴더 구조 밖 파일 3개는 내가 승인하고 CLAUDE.md에 추가하도록 지시함.
12/8 Date.now() 오류: Next 16 Cache Components 때문에 머리말의 로그인 확인이 미리 렌더링되며 생긴 문제. AI가 공식 문서를 찾아 원인을 설명했고, 두 가지 해결책 중 로그아웃 후 버튼이 남는 위험이 있는 캐시 방식은 빼고 connection() 방식으로 고침.
12/8 — 스킬 사용
- /trait-sentences 배려·협력 공감, 나눔 → 문장 템플릿과 seed SQL 생성
- 내가 고친 것: ('교실의'->'학교의'로 변경)
- Supabase SQL Editor에서 실행, 행특 작성 화면에 새 키워드가 나오는지 확인
### 12/__ — (무엇을 했나)
- 시킨 것(프롬프트 요지):
- 결과:
- 내가 판단하고 고친 것:
- 커밋: https://github.com/____/____/commit/____

## 4. 잘된 사례 (답안지 6-3)
- 프롬프트:
- 결과:
- 어떻게 활용했나:
- 근거(캡처/커밋):

## 5. 기대와 달랐던 사례 (답안지 6-3-2)
- 프롬프트:
- 무엇이 문제였나:
- 어떻게 고쳤나:
- 근거(캡처/커밋):

## 6. AI 결과를 직접 검토·수정한 사례 (답안지 6-3-3)
- AI가 만든 것:
- 내가 발견한 문제 (reviewer 지적 / 직접 테스트 / 기재요령 대조 등):
- 고친 내용:
- 커밋 링크:

## 7. 느낀 점과 다음에 달리 할 점 (답안지 6-4, 5줄 내외)
- 도움이 된 점:
- 도움이 안 된 점:
- 다음에 달리 할 점:

---
12/8 행특 작성 기능(문장 생성·기록 저장·작성 화면) — Claude Code 기록
- 막힌 일: `next build`가 `/students/[id]`에서 실패. cacheComponents 켜진 상태에서 `useParams()`는 Suspense 경계가 필요함 → `students/[id]/loading.tsx` 추가로 해결.
- 계획 단계에서 발견: keywords에 sort_order 없음, CLAUDE.md "기본 400"이 DB 제약(300/500)과 모순 → 승인 받아 sort_order 추가, 기본 500으로 통일.
- reviewer 지적으로 고친 것: 저장·수정의 다단계 쓰기 실패 처리(되돌리기 결과 확인, 부분 성공 안내), record_keywords RLS에 '볼 수 있는 키워드만' 조건 추가, DB에 ○○ 금지 check 추가, 본문이 객체가 아닐 때 영어 오류 문구 노출 수정.
