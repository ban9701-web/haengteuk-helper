import { z } from "zod";
import { countChars, hasPlaceholder } from "@/lib/compose";

// ---------------------------------------------------------------------
// 학생: 반 + 번호 + 가명(또는 이니셜)만 저장한다. 실명·생년월일·연락처 없음.
// 길이 제한은 supabase/schema.sql의 check 제약과 같게 맞춘다.
// ---------------------------------------------------------------------
const classLabel = z
  .string({ error: "반을 입력해 주세요." })
  .trim()
  .min(1, "반을 입력해 주세요.")
  .max(20, "반은 20자 이내로 입력해 주세요.");

const studentNumber = z
  .number({ error: "번호는 숫자로 입력해 주세요." })
  .int("번호는 정수로 입력해 주세요.")
  .min(1, "번호는 1~60 사이로 입력해 주세요.")
  .max(60, "번호는 1~60 사이로 입력해 주세요.");

const alias = z
  .string({ error: "가명을 입력해 주세요." })
  .trim()
  .min(1, "가명을 입력해 주세요.")
  .max(10, "가명은 10자 이내로 입력해 주세요.");

export const studentCreateSchema = z.strictObject({
  class_label: classLabel,
  number: studentNumber,
  alias,
});

export const studentUpdateSchema = z
  .strictObject({
    class_label: classLabel.optional(),
    number: studentNumber.optional(),
    alias: alias.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "바꿀 내용을 입력해 주세요.");

export const idSchema = z.uuid();

export type StudentCreate = z.infer<typeof studentCreateSchema>;
export type StudentUpdate = z.infer<typeof studentUpdateSchema>;

// ---------------------------------------------------------------------
// 문장 생성: 키워드 id 1~10개. '다시 뽑기'면 직전 picks를 함께 보낸다.
// ---------------------------------------------------------------------
export const MAX_KEYWORDS = 10;
const CHECK_INPUT = "입력 내용을 확인해 주세요.";

const keywordId = z.uuid({ error: "키워드를 다시 골라 주세요." });

const uniqueIds = (ids: string[]) => new Set(ids).size === ids.length;

export const composeSchema = z.strictObject({
  keyword_ids: z
    .array(keywordId, { error: "키워드를 1개 이상 골라 주세요." })
    .min(1, "키워드를 1개 이상 골라 주세요.")
    .max(MAX_KEYWORDS, `키워드는 ${MAX_KEYWORDS}개까지 고를 수 있습니다.`)
    .refine(uniqueIds, "같은 키워드를 두 번 고를 수 없습니다."),
  // 키워드 id → 직전에 고른 템플릿 번호(템플릿은 최대 5개라 0~4)
  previous_picks: z
    .record(
      z.uuid({ error: CHECK_INPUT }),
      z.number({ error: CHECK_INPUT }).int(CHECK_INPUT).min(0, CHECK_INPUT).max(4, CHECK_INPUT),
      { error: CHECK_INPUT },
    )
    .optional(),
});

// ---------------------------------------------------------------------
// 행특 기록 저장. 길이는 공백 포함 문자 수([...text].length)로 센다.
// ○○가 남아 있으면 저장하지 않는다.
// ---------------------------------------------------------------------
export const CHAR_LIMITS = [300, 500] as const;
export const DEFAULT_CHAR_LIMIT = 500;
export const MAX_CONTENT_CHARS = 1000;
export const PLACEHOLDER_ERROR = "○○ 부분을 채운 뒤 저장해 주세요";

const recordContent = z
  .string({ error: "내용을 입력해 주세요." })
  .trim()
  .refine((v) => countChars(v) >= 1, "내용을 입력해 주세요.")
  .refine(
    (v) => countChars(v) <= MAX_CONTENT_CHARS,
    `내용은 ${MAX_CONTENT_CHARS}자 이내로 입력해 주세요.`,
  )
  .refine((v) => !hasPlaceholder(v), PLACEHOLDER_ERROR);

const charLimit = z.union([z.literal(300), z.literal(500)], {
  error: "글자수 제한은 300자 또는 500자 중에서 골라 주세요.",
});

const recordKeywordIds = z
  .array(keywordId, { error: "키워드를 다시 골라 주세요." })
  .max(MAX_KEYWORDS, `키워드는 ${MAX_KEYWORDS}개까지 고를 수 있습니다.`)
  .refine(uniqueIds, "같은 키워드를 두 번 고를 수 없습니다.");

export const recordCreateSchema = z.strictObject({
  student_id: z.uuid({ error: "학생을 찾을 수 없습니다." }),
  content: recordContent,
  char_limit: charLimit,
  keyword_ids: recordKeywordIds.default([]),
});

export const recordUpdateSchema = z
  .strictObject({
    content: recordContent.optional(),
    char_limit: charLimit.optional(),
    keyword_ids: recordKeywordIds.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "바꿀 내용을 입력해 주세요.");

export type ComposeInput = z.infer<typeof composeSchema>;
export type RecordCreate = z.infer<typeof recordCreateSchema>;
export type RecordUpdate = z.infer<typeof recordUpdateSchema>;

/** zod 오류 중 첫 번째 메시지를 사용자 안내 문구로 쓴다. */
export function firstIssueMessage(error: z.ZodError): string {
  const issue = error.issues[0];
  // 알 수 없는 필드, 본문 자체가 객체가 아님 등 직접 정의하지 않은 오류는 일반 문구로 바꾼다.
  if (
    !issue ||
    (issue.path.length === 0 && issue.code === "invalid_type") ||
    issue.code === "unrecognized_keys" ||
    issue.code === "invalid_key" ||
    issue.code === "invalid_element"
  ) {
    return "입력 내용을 확인해 주세요.";
  }
  return issue.message;
}
