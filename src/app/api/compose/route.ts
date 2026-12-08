import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { composeDraft, type Picks } from "@/lib/compose";
import { composeSchema, firstIssueMessage } from "@/lib/validation";

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

type KeywordRow = {
  id: string;
  label: string;
  sentences: string[];
  sort_order: number;
  categories: { sort_order: number } | null;
};

/**
 * 키워드 id 1~10개 → 문장 초안 + 글자수(공백 포함). DB에 저장하지 않는다.
 * 외부 AI를 부르지 않고 키워드 템플릿만 조합하므로 학생 정보가 밖으로 나가지 않는다.
 */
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

  const parsed = composeSchema.safeParse(body);
  if (!parsed.success) return jsonError(firstIssueMessage(parsed.error), 400);
  const { keyword_ids, previous_picks } = parsed.data;

  // RLS 때문에 기본 키워드와 내 키워드만 조회된다.
  const { data, error } = await supabase
    .from("keywords")
    .select("id, label, sentences, sort_order, categories(sort_order)")
    .in("id", keyword_ids)
    .overrideTypes<KeywordRow[], { merge: false }>();

  if (error) {
    return jsonError(
      "문장을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.",
      500,
    );
  }
  if (data.length !== keyword_ids.length) {
    return jsonError(
      "찾을 수 없는 키워드가 있습니다. 화면을 새로고침한 뒤 다시 골라 주세요.",
      400,
    );
  }

  // 이번에 고른 키워드의 직전 번호만 넘긴다.
  const previousPicks: Picks | undefined = previous_picks
    ? Object.fromEntries(
        Object.entries(previous_picks).filter(([id]) =>
          keyword_ids.includes(id),
        ),
      )
    : undefined;

  const result = composeDraft(
    data.map((k) => ({
      id: k.id,
      label: k.label,
      sentences: k.sentences,
      keywordSortOrder: k.sort_order,
      categorySortOrder: k.categories?.sort_order ?? 0,
    })),
    { previousPicks },
  );

  return NextResponse.json({
    text: result.text,
    char_count: result.charCount,
    picks: result.picks,
  });
}
