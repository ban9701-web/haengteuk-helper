import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { firstIssueMessage, studentCreateSchema } from "@/lib/validation";

const STUDENT_COLUMNS = "id, class_label, number, alias, created_at";

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

type StudentRow = {
  id: string;
  class_label: string;
  number: number;
  alias: string;
  created_at: string;
  records: { count: number }[] | null;
};

/** 내 학생 목록 (반 → 번호 순). has_record: 저장한 행특 기록이 1개 이상인지 */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("로그인이 필요합니다.", 401);

  const { data, error } = await supabase
    .from("students")
    .select(`${STUDENT_COLUMNS}, records(count)`)
    .eq("owner_id", user.id)
    .order("class_label", { ascending: true })
    .order("number", { ascending: true })
    .overrideTypes<StudentRow[], { merge: false }>();

  if (error) {
    return jsonError(
      "학생 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.",
      500,
    );
  }
  const students = data.map(({ records, ...s }) => ({
    ...s,
    has_record: (records?.[0]?.count ?? 0) > 0,
  }));
  return NextResponse.json({ students });
}

/** 학생 추가 */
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

  const parsed = studentCreateSchema.safeParse(body);
  if (!parsed.success) return jsonError(firstIssueMessage(parsed.error), 400);

  // owner_id는 DB 기본값 auth.uid()로 채워지고, RLS가 다시 확인한다.
  const { data, error } = await supabase
    .from("students")
    .insert(parsed.data)
    .select(STUDENT_COLUMNS)
    .single();

  if (error) {
    if (error.code === "23505") {
      return jsonError("이미 등록된 번호입니다.", 409);
    }
    if (error.code === "23514") {
      return jsonError("입력 내용을 확인해 주세요.", 400);
    }
    return jsonError(
      "학생을 추가하지 못했습니다. 잠시 후 다시 시도해 주세요.",
      500,
    );
  }
  return NextResponse.json({ student: data }, { status: 201 });
}
