# 행특 도우미

학생의 행동 특성을 카테고리별 키워드로 골라 클릭하면, 학교생활기록부 **'행동특성 및 종합의견'** 문장 초안을 만들어 주는 교사용 웹앱입니다.
초안은 교사가 직접 다듬어 저장하고, 나이스에 붙여 넣어 사용합니다.

- **배포 주소:** https://haengteuk-helper-two.vercel.app
- **AI 활용 기록:** [docs/ai-log.md](docs/ai-log.md)

## 해결하려는 문제
아이들을 1년동안 가르치면 어떤 부분에 재능과 잠재력을 가지고 있는지는 확인하기 쉽다. 하지만 그 부분을 글로 작성하는데 있어 어려움이 있다. 이를 키워드화 시켜 카테고리에서 골라 작성한다면 좋겠다는 생각이 들었다.

## 주요 기능
1. **학생 관리:** 반·번호·가명(또는 이니셜)으로 학생 등록, 수정, 삭제. 목록에서 행특 작성 여부 표시
2. **문장 생성:** 카테고리별 키워드 클릭 → 서버가 템플릿을 조합해 문장 초안 생성 → 편집 → 저장
   - 글자수(공백 포함) 실시간 표시, 제한 300/500자 선택(기본 500자), 초과 시 빨간색 경고(저장은 가능)
   - 교사가 채워야 할 `○○` 자리를 강조하고, 남아 있으면 저장하지 않음
   - 나이스에 붙여 넣을 수 있도록 복사 버튼 제공
   - 저장한 기록 목록에서 불러와 수정, 삭제
3. **키워드 관리:** 준비 중. 현재는 기본 키워드만 사용할 수 있고, 나만의 키워드·문장 추가·수정·삭제 화면은 아직 만들지 않았습니다.

## 화면
| 로그인 | 학생 목록 | 행특 작성 |
|---|---|---|
| ![로그인](docs/images/login.png) | ![학생관리](docs/images/students.png) | ![행특 작성](docs/images/compose.png) |

## 사용 기술
- 프런트엔드: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4
- 백엔드: Next.js Route Handlers(`src/app/api`), zod 입력 검증, 세션 갱신·로그인 확인은 `src/proxy.ts`
- 데이터베이스·인증: Supabase (PostgreSQL, 이메일 Auth, RLS), `@supabase/ssr`
- 테스트: Node 내장 테스트 러너로 문장 조합 로직 검사 (`npm test`)
- 배포: [Vercel](https://haengteuk-helper-two.vercel.app) (GitHub main 브랜치 푸시 시 자동 배포)
- AI 도구: Claude Code (CLAUDE.md, 스킬, 서브에이전트, 훅)

## 실행 방법
```bash
git clone https://github.com/ban9701-web/haengteuk-helper.git
cd haengteuk-helper
npm install
cp .env.example .env.local   # Supabase URL과 anon(publishable) key 입력
npm run dev                  # http://localhost:3000
```
DB 준비: Supabase SQL Editor에서 `supabase/schema.sql` → `supabase/seed.sql` 순서로 실행

## 개인정보와 보안
- 학생 실명은 저장하지 않습니다 (반·번호·가명만 저장).
- 문장 생성은 서버에서 템플릿을 조합하며, 학생 정보를 외부 AI 서비스로 보내지 않습니다.
- 모든 테이블에 RLS를 적용해 교사 본인의 데이터만 읽고 쓸 수 있습니다.
