# CLAUDE.md — 행특 도우미

## 프로젝트 개요
초등 담임교사가 학생의 행동 특성을 **카테고리 → 키워드**로 골라 클릭하면,
학교생활기록부 '행동특성 및 종합의견' 문장 **초안**을 자동으로 조합해 주는 웹앱.
교사는 초안을 직접 다듬어 저장하고, 나이스(NEIS)에 붙여 넣는다.

핵심 기능 (이 3가지 밖으로 범위를 넓히지 말 것)
1. 학생 관리: 반·번호·가명으로 학생 등록/수정/삭제
2. 문장 생성: 키워드 클릭 → 서버가 문장 조합 → 교사가 편집 → 저장 (글자수 표시)
3. 키워드 관리: 기본 키워드에 더해 교사가 자기만의 키워드와 문장을 추가/수정/삭제

## 기술 스택
- Next.js (App Router) + TypeScript + Tailwind CSS
- Supabase: PostgreSQL + Auth(이메일 로그인), 클라이언트는 `@supabase/ssr`
- 입력 검증: zod
- 배포: Vercel (GitHub main 브랜치 푸시 시 자동 배포)

## 폴더 구조
```
src/app/(auth)/login/page.tsx        로그인·회원가입
src/app/students/page.tsx            학생 목록 + 추가
src/app/students/[id]/page.tsx       키워드 선택 → 문장 생성 → 편집 → 저장
src/app/students/[id]/loading.tsx    위 화면의 Suspense 경계(useParams) + 로딩 문구
src/app/keywords/page.tsx            내 키워드 관리
src/app/api/**/route.ts              모든 서버 로직 (아래 API 목록)
src/lib/supabase/server.ts           서버용 Supabase 클라이언트 (쿠키 세션)
src/lib/supabase/client.ts           브라우저용 클라이언트 (로그인에만 사용)
src/lib/auth-errors.ts               Supabase Auth 오류 → 한국어 안내 문구
src/proxy.ts                         세션 갱신 + 비로그인 시 /students·/keywords → /login (Next 16의 middleware)
src/components/AppHeader.tsx         모든 화면 위쪽: 앱 이름 + 로그아웃 버튼
src/lib/validation.ts                zod 스키마 모음
src/lib/compose.ts                   문장 조합 로직 (순수 함수, 테스트 가능하게)
src/lib/compose.test.mjs             compose.ts 테스트 (npm test, Node 내장 테스트 러너)
supabase/schema.sql                  테이블 + RLS
supabase/seed.sql                    기본 카테고리·키워드
supabase/migration-records-feature.sql  기존 DB에 행특 작성 기능용 변경 적용 (1회 실행)
```

## API 목록 (화면은 반드시 이 API를 fetch로 호출한다)
| 메서드·경로 | 하는 일 |
|---|---|
| GET /api/categories | 카테고리 + 키워드 목록 (기본 + 내 것) |
| POST /api/keywords, PATCH·DELETE /api/keywords/[id] | 내 키워드 추가·수정·삭제 |
| GET·POST /api/students, GET·PATCH·DELETE /api/students/[id] | 학생 CRUD (목록에 작성 여부 has_record 포함) |
| POST /api/compose | 키워드 id 배열 → 문장 초안 생성 (DB 저장 안 함) |
| GET·POST /api/records, PATCH·DELETE /api/records/[id] | 작성한 행특 저장·조회·수정·삭제 |

## 반드시 지킬 규칙

### 구조
- 화면 컴포넌트에서 Supabase로 데이터를 직접 읽고 쓰지 않는다. 데이터는 항상 `/api/*`를 거친다. (예외: 로그인/로그아웃)
- 모든 API는 맨 앞에서 로그인 여부를 확인하고, 안 되어 있으면 401을 돌려준다.
- 모든 POST/PATCH 본문은 `src/lib/validation.ts`의 zod 스키마로 검증하고, 실패하면 400을 돌려준다.
- 오류 응답 형식은 `{ "error": "사용자에게 보여줄 한국어 문장" }` 하나로 통일한다. 내부 오류 메시지를 그대로 노출하지 않는다.
- 화면은 로딩 중, 빈 목록, 오류를 각각 안내 문구로 보여준다. 모바일(360px)에서도 깨지지 않아야 한다.

### 보안·키
- 키는 `.env.local`과 Vercel Environment Variables에만 둔다. 코드에 키 문자열을 쓰지 않는다.
- 브라우저에는 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`(publishable key)만 노출한다.
- service_role / secret key는 이 프로젝트에서 **사용하지 않는다.** 모든 권한은 RLS로 처리한다.
- 테이블을 새로 만들면 같은 SQL 안에서 RLS를 켜고 정책을 함께 작성한다.

### 개인정보
- 학생은 `반 + 번호 + 가명(또는 이니셜)`으로만 저장한다. 실명, 생년월일, 연락처 컬럼을 만들지 않는다.
- 테스트 데이터에도 실제 이름을 쓰지 않는다.
- 문장 생성에 외부 AI API를 호출하지 않는다. 학생 정보가 외부로 나가지 않도록 문장은 서버에서 템플릿을 조합해 만든다.

### 생활기록부 문체 (seed 데이터, 문장 템플릿, 생성 결과에 모두 적용)
- 문장은 `~함.`, `~임.`, `~보임.`처럼 명사형으로 끝낸다.
- 학생 이름이나 '이 학생은' 같은 주어를 넣지 않는다.
- 다른 학생과 비교하는 표현(가장, 누구보다, 반에서 제일)을 쓰지 않는다.
- 부모의 직업·경제력, 사교육, 교외 수상 등 기재요령에서 금지한 내용을 넣지 않는다.
- 개선이 필요한 특성은 '관찰한 구체적 상황 + 변화 노력'으로 쓰고, 상황은 `○○` 자리표시로 남겨 교사가 채우게 한다.
- `○○`가 남아 있는 내용은 **저장 API에서 400으로 거절**하고, 화면에서 해당 부분을 강조한다.

### 글자수
- 글자수는 공백 포함 문자 수(`[...text].length`)로 센다.
- 제한값은 학생부 기준에 맞춰 300 또는 500 중 교사가 고른다(기본 500). 초과하면 저장은 허용하되 빨간색으로 경고한다.

### 커밋 메시지
- 형식: `종류: 한 일` (한국어). 종류는 feat, fix, refactor, style, docs, chore, db
- 예: `feat: 키워드 클릭 시 문장 초안 생성 API 추가`
- AI가 만든 코드를 내가 검토해 고친 커밋은 메시지 끝에 `(AI 결과 검토 수정)`을 붙인다.

## 작업 방식
- 기능 하나를 마칠 때마다 `reviewer` 서브에이전트에게 변경 파일 검토를 맡긴다.
- 새 키워드 문장이 필요하면 `/trait-sentences` 스킬을 쓴다.
- 한 번에 한 기능씩 만들고, 동작을 확인한 뒤 커밋한다. 커밋과 푸시는 사람이 직접 한다.
- 막혔던 일이나 AI 결과를 고친 일은 `docs/ai-log.md`에 적는다.

## 하지 말 것
- 요청하지 않은 라이브러리 추가, 폴더 구조 변경, 기능 확장
- `.env*` 파일 내용 읽기·출력
- RLS를 끄거나 `using (true)` 정책 만들기
