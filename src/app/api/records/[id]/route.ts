import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  firstIssueMessage,
  idSchema,
  recordUpdateSchema,
} from "@/lib/validation";

const RECORD_COLUMNS =
  "id, student_id, content, char_limit, created_at, updated_at, record_keywords(keyword_id)";
const NOT_FOUND = "기록을 찾을 수 없습니다.";
const SAVE_FAILED = "수정하지 못했습니다. 잠시 후 다시 시도해 주세요.";
const KEYWORDS_NOT_CHANGED =
  "내용은 저장되었지만 키워드를 바꾸지 못했습니다. 다시 시도해 주세요.";

type RecordRow = {
  id: string;
  student_id: string;
  content: string;
  char_limit: number;
  created_at: string;
  updated_at: string;
  record_keywords: { keyword_id: string }[] | null;
};

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function toRecord(row: RecordRow) {
  const { record_keywords, ...rest } = row;
  return {
    ...rest,
    keyword_ids: (record_keywords ?? []).map((rk) => rk.keyword_id),
  };
}

/**
 * 행특 기록 수정 (내용·글자수 제한·키워드 중 보낸 것만).
 * keyword_ids를 보내면 연결된 키워드를 통째로 바꾼다.
 */
export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/records/[id]">,
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("로그인이 필요합니다.", 401);

  const { id } = await ctx.params;
  if (!idSchema.safeParse(id).success) return jsonError(NOT_FOUND, 404);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("입력 내용을 확인해 주세요.", 400);
  }

  const parsed = recordUpdateSchema.safeParse(body);
  if (!parsed.success) return jsonError(firstIssueMessage(parsed.error), 400);
  const { keyword_ids, ...fields } = parsed.data;

  // 볼 수 있는 키워드(기본 + 내 것)만 연결한다.
  if (keyword_ids && keyword_ids.length > 0) {
    const { data: found, error: kwError } = await supabase
      .from("keywords")
      .select("id")
      .in("id", keyword_ids);
    if (kwError) return jsonError(SAVE_FAILED, 500);
    if (found.length !== keyword_ids.length) {
      return jsonError(
        "찾을 수 없는 키워드가 있습니다. 화면을 새로고침한 뒤 다시 저장해 주세요.",
        400,
      );
    }
  }

  // 키워드를 바꿀 때 실패하면 되살릴 수 있도록, 내용을 바꾸기 전에 기존 연결을 읽어 둔다.
  let oldKeywordIds: string[] = [];
  if (keyword_ids) {
    const { data: old, error: oldError } = await supabase
      .from("record_keywords")
      .select("keyword_id")
      .eq("record_id", id);
    if (oldError) return jsonError(SAVE_FAILED, 500);
    oldKeywordIds = old.map((o) => o.keyword_id);
  }

  // 키워드만 바꿔도 updated_at이 갱신되도록 records를 항상 update한다
  // (값은 트리거가 now()로 덮어쓴다). RLS와 owner_id 조건 때문에 남의 기록은 0행 → 404.
  const { data: updated, error: updateError } = await supabase
    .from("records")
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("owner_id", user.id)
    .select(RECORD_COLUMNS)
    .maybeSingle()
    .overrideTypes<RecordRow | null, { merge: false }>();

  if (updateError) {
    if (updateError.code === "23514") {
      return jsonError("입력 내용을 확인해 주세요.", 400);
    }
    return jsonError(SAVE_FAILED, 500);
  }
  if (!updated) return jsonError(NOT_FOUND, 404);

  if (keyword_ids) {
    const { error: deleteError } = await supabase
      .from("record_keywords")
      .delete()
      .eq("record_id", id);
    if (deleteError) return jsonError(KEYWORDS_NOT_CHANGED, 500);

    if (keyword_ids.length > 0) {
      const { error: linkError } = await supabase
        .from("record_keywords")
        .insert(keyword_ids.map((keyword_id) => ({ record_id: id, keyword_id })));
      if (linkError) {
        // 새 연결이 실패하면 이전 키워드 연결을 되살린다.
        if (oldKeywordIds.length > 0) {
          const { error: restoreError } = await supabase
            .from("record_keywords")
            .insert(oldKeywordIds.map((keyword_id) => ({ record_id: id, keyword_id })));
          if (restoreError) {
            return jsonError(
              "내용은 저장되었지만 키워드 연결이 지워졌습니다. 키워드를 다시 골라 '이 기록 수정'을 눌러 주세요.",
              500,
            );
          }
        }
        return jsonError(KEYWORDS_NOT_CHANGED, 500);
      }
    }
  }

  // 결과는 update 응답으로 만든다. 키워드를 바꿨으면 새 목록으로 덮어쓴다.
  const record = toRecord(updated);
  return NextResponse.json({
    record: keyword_ids ? { ...record, keyword_ids } : record,
  });
}

/** 행특 기록 삭제 (record_keywords는 on delete cascade로 함께 삭제) */
export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<"/api/records/[id]">,
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("로그인이 필요합니다.", 401);

  const { id } = await ctx.params;
  if (!idSchema.safeParse(id).success) return jsonError(NOT_FOUND, 404);

  const { data, error } = await supabase
    .from("records")
    .delete()
    .eq("id", id)
    .eq("owner_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return jsonError("삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.", 500);
  }
  if (!data) return jsonError(NOT_FOUND, 404);
  return new NextResponse(null, { status: 204 });
}
