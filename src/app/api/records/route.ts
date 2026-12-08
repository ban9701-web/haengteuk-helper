import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  firstIssueMessage,
  idSchema,
  recordCreateSchema,
} from "@/lib/validation";

const RECORD_COLUMNS =
  "id, student_id, content, char_limit, created_at, updated_at, record_keywords(keyword_id)";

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

/** 학생 한 명의 행특 기록 (최근 저장·수정한 것부터) */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("로그인이 필요합니다.", 401);

  const studentId = request.nextUrl.searchParams.get("student_id");
  if (!idSchema.safeParse(studentId).success) {
    return jsonError("학생을 찾을 수 없습니다.", 400);
  }

  const { data, error } = await supabase
    .from("records")
    .select(RECORD_COLUMNS)
    .eq("student_id", studentId!)
    .eq("owner_id", user.id)
    .order("updated_at", { ascending: false })
    .overrideTypes<RecordRow[], { merge: false }>();

  if (error) {
    return jsonError(
      "저장한 기록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.",
      500,
    );
  }
  return NextResponse.json({ records: data.map(toRecord) });
}

/** 행특 기록 저장 + 사용한 키워드를 record_keywords에 연결 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("로그인이 필요합니다.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("입력 내용을 확인해 주세요.", 400);
  }

  const parsed = recordCreateSchema.safeParse(body);
  if (!parsed.success) return jsonError(firstIssueMessage(parsed.error), 400);
  const { student_id, content, char_limit, keyword_ids } = parsed.data;

  // 내 학생인지 확인 (RLS로도 막히지만, 404로 분명하게 안내하기 위함)
  const { data: student, error: studentError } = await supabase
    .from("students")
    .select("id")
    .eq("id", student_id)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (studentError) {
    return jsonError("저장하지 못했습니다. 잠시 후 다시 시도해 주세요.", 500);
  }
  if (!student) return jsonError("학생을 찾을 수 없습니다.", 404);

  // 볼 수 있는 키워드(기본 + 내 것)만 연결한다.
  if (keyword_ids.length > 0) {
    const { data: found, error: kwError } = await supabase
      .from("keywords")
      .select("id")
      .in("id", keyword_ids);
    if (kwError) {
      return jsonError("저장하지 못했습니다. 잠시 후 다시 시도해 주세요.", 500);
    }
    if (found.length !== keyword_ids.length) {
      return jsonError(
        "찾을 수 없는 키워드가 있습니다. 화면을 새로고침한 뒤 다시 저장해 주세요.",
        400,
      );
    }
  }

  // owner_id는 DB 기본값 auth.uid()로 채워지고, RLS가 학생 소유까지 다시 확인한다.
  const { data: created, error: insertError } = await supabase
    .from("records")
    .insert({ student_id, content, char_limit })
    .select("id, student_id, content, char_limit, created_at, updated_at")
    .single()
    .overrideTypes<Omit<RecordRow, "record_keywords">, { merge: false }>();

  if (insertError) {
    if (insertError.code === "23514") {
      return jsonError("입력 내용을 확인해 주세요.", 400);
    }
    return jsonError("저장하지 못했습니다. 잠시 후 다시 시도해 주세요.", 500);
  }

  if (keyword_ids.length > 0) {
    const { error: linkError } = await supabase
      .from("record_keywords")
      .insert(keyword_ids.map((keyword_id) => ({ record_id: created.id, keyword_id })));
    if (linkError) {
      // 키워드 연결이 실패하면 반쪽짜리 기록이 남지 않도록 되돌린다.
      const { error: rollbackError } = await supabase
        .from("records")
        .delete()
        .eq("id", created.id);
      if (rollbackError) {
        // 되돌리기도 실패: 키워드 없는 기록이 남았으니 다시 누르지 말고 새로고침하도록 안내한다.
        return jsonError(
          "기록은 저장되었지만 키워드를 연결하지 못했습니다. 화면을 새로고침해 확인해 주세요.",
          500,
        );
      }
      return jsonError("저장하지 못했습니다. 잠시 후 다시 시도해 주세요.", 500);
    }
  }

  // 결과는 insert 응답 + 연결한 키워드로 만든다(다시 조회하다 실패해 중복 저장되는 일을 막음).
  return NextResponse.json(
    { record: { ...created, keyword_ids } },
    { status: 201 },
  );
}
