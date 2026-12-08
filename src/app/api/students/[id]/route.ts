import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  firstIssueMessage,
  idSchema,
  studentUpdateSchema,
} from "@/lib/validation";

const STUDENT_COLUMNS = "id, class_label, number, alias, created_at";
const NOT_FOUND = "학생을 찾을 수 없습니다.";

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

/** 학생 한 명 (행특 작성 화면 위쪽에 표시) */
export async function GET(
  _request: NextRequest,
  ctx: RouteContext<"/api/students/[id]">,
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("로그인이 필요합니다.", 401);

  const { id } = await ctx.params;
  if (!idSchema.safeParse(id).success) return jsonError(NOT_FOUND, 404);

  const { data, error } = await supabase
    .from("students")
    .select(STUDENT_COLUMNS)
    .eq("id", id)
    .eq("owner_id", user.id)
    .maybeSingle();

  if (error) {
    return jsonError(
      "학생 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.",
      500,
    );
  }
  if (!data) return jsonError(NOT_FOUND, 404);
  return NextResponse.json({ student: data });
}

/** 학생 수정 (반·번호·가명 중 바꿀 것만) */
export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/students/[id]">,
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

  const parsed = studentUpdateSchema.safeParse(body);
  if (!parsed.success) return jsonError(firstIssueMessage(parsed.error), 400);

  // RLS와 owner_id 조건 때문에 남의 학생은 0행이 되어 404가 된다.
  const { data, error } = await supabase
    .from("students")
    .update(parsed.data)
    .eq("id", id)
    .eq("owner_id", user.id)
    .select(STUDENT_COLUMNS)
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      return jsonError("이미 등록된 번호입니다.", 409);
    }
    if (error.code === "23514") {
      return jsonError("입력 내용을 확인해 주세요.", 400);
    }
    return jsonError(
      "학생 정보를 수정하지 못했습니다. 잠시 후 다시 시도해 주세요.",
      500,
    );
  }
  if (!data) return jsonError(NOT_FOUND, 404);
  return NextResponse.json({ student: data });
}

/** 학생 삭제 (작성한 행특 기록도 함께 삭제됨: on delete cascade) */
export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<"/api/students/[id]">,
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("로그인이 필요합니다.", 401);

  const { id } = await ctx.params;
  if (!idSchema.safeParse(id).success) return jsonError(NOT_FOUND, 404);

  const { data, error } = await supabase
    .from("students")
    .delete()
    .eq("id", id)
    .eq("owner_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return jsonError(
      "학생을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.",
      500,
    );
  }
  if (!data) return jsonError(NOT_FOUND, 404);
  return new NextResponse(null, { status: 204 });
}
