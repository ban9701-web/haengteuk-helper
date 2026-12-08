import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

type KeywordRow = {
  id: string;
  label: string;
  sentences: string[];
  sort_order: number;
  owner_id: string | null;
};

type CategoryRow = {
  id: string;
  name: string;
  sort_order: number;
  owner_id: string | null;
  keywords: KeywordRow[] | null;
};

/**
 * 카테고리 + 키워드 목록 (기본 + 내 것, sort_order 순).
 * 어떤 행이 보일지는 RLS가 정한다: owner_id가 null(기본)이거나 내 것.
 */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("로그인이 필요합니다.", 401);

  const { data, error } = await supabase
    .from("categories")
    .select(
      "id, name, sort_order, owner_id, keywords(id, label, sentences, sort_order, owner_id)",
    )
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true })
    .order("sort_order", { referencedTable: "keywords", ascending: true })
    .order("created_at", { referencedTable: "keywords", ascending: true })
    .overrideTypes<CategoryRow[], { merge: false }>();

  if (error) {
    return jsonError(
      "키워드 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.",
      500,
    );
  }

  // owner_id 대신 is_mine만 내보낸다(다른 사용자 id를 화면에 보낼 이유가 없음).
  const categories = data.map((c) => ({
    id: c.id,
    name: c.name,
    sort_order: c.sort_order,
    is_mine: c.owner_id === user.id,
    keywords: (c.keywords ?? []).map((k) => ({
      id: k.id,
      label: k.label,
      sentences: k.sentences,
      sort_order: k.sort_order,
      is_mine: k.owner_id === user.id,
    })),
  }));

  return NextResponse.json({ categories });
}
