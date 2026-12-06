import { z } from "zod";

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

/** zod 오류 중 첫 번째 메시지를 사용자 안내 문구로 쓴다. */
export function firstIssueMessage(error: z.ZodError): string {
  const issue = error.issues[0];
  // 알 수 없는 필드 등 직접 정의하지 않은 오류는 일반 문구로 바꾼다.
  if (!issue || issue.code === "unrecognized_keys") {
    return "입력 내용을 확인해 주세요.";
  }
  return issue.message;
}
