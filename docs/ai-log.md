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
12/6 — Supabase 연결과 로그인
- 시킨 것: @supabase/ssr로 server/client 클라이언트, 비로그인 리다이렉트, 로그인·회원가입 화면, 헤더 로그아웃 (코드 전에 계획 먼저 받음)
- 결과: Next.js 16에서는 middleware.ts가 proxy.ts로 이름이 바뀌어 src/proxy.ts로 만듦 (AI가 node_modules/next/dist/docs 확인 후 반영)
- 결정: proxy.ts, components/, lib/auth-errors.ts를 CLAUDE.md 폴더 구조에 추가. 헤더에 학생·키워드 링크는 요청 범위 밖이라 넣지 않음
- 커밋:
12/6 — 학생 관리 (API + /students 화면)
- 시킨 것: 처음엔 "학생 관리 진행해줘"만 말함 → AI가 계획 없이 코드부터 작성. 중간에 끊고 요구사항과 "계획 먼저"를 다시 요청
- AI 결과와 요청의 차이: 중복 안내 문구가 다름("같은 반에 같은 번호의 학생이 이미 있습니다." → "이미 등록된 번호입니다."), 목록이 반별로 묶이지 않고 한 줄 목록이었음
- 내가 판단한 것: 이미 만든 코드를 버리지 않고 두 가지만 고치게 함. 요청에 없던 '추가 후 번호 +1'은 연속 입력에 편해서 남김
- 막힌 일: React 린트(set-state-in-effect)가 useEffect 안 setState를 잡음 → effect 안에서 fetch().then()으로 반영하고 다시 시도는 reloadKey로 처리
- reviewer 지적(낮음 4건) 반영: API 쿼리에 owner_id 조건 추가(RLS와 이중 방어), 동시 저장·삭제 시 '처리 중' 상태가 서로 풀리던 문제(Set으로 관리), 화면·DB 정렬 차이(추가·수정 후 서버 목록 다시 불러옴), 로그인 만료 시 /login으로 이동
- 재검토에서 위 수정이 만든 새 문제 2건 발견 → 고침: 다시 불러오기가 실패하면 저장은 됐는데 목록이 오류 화면으로 바뀜(조용한 갱신은 실패해도 목록 유지), 늦게 온 응답이 삭제한 학생을 되살릴 수 있음(삭제 후에도 다시 불러옴), A 저장이 끝나면 B 편집창이 닫힘
- 커밋:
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
