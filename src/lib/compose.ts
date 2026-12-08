// ---------------------------------------------------------------------
// 문장 조합 로직 (순수 함수). DB·네트워크를 모르고, 같은 입력 + 같은 random이면 같은 결과.
// 외부 AI를 쓰지 않고 키워드에 저장된 템플릿만 조합한다.
// 화면에서도 글자수·○○ 확인에 쓰므로 서버 전용 코드를 import하지 않는다.
// ---------------------------------------------------------------------

/** 교사가 채워야 할 자리표시. 남아 있으면 저장 API가 400으로 거절한다. */
export const PLACEHOLDER = "○○";

export type ComposeKeyword = {
  id: string;
  sentences: string[];
  categorySortOrder: number;
  keywordSortOrder: number;
  label: string;
};

/** 키워드 id → 고른 템플릿 번호(0부터) */
export type Picks = Record<string, number>;

export type ComposeOptions = {
  /** '다시 뽑기'일 때 직전 결과의 picks. 템플릿이 2개 이상인 키워드는 다른 번호를 고른다. */
  previousPicks?: Picks;
  /** 0 이상 1 미만의 수를 돌려주는 함수. 테스트에서 고정값을 넣는다. */
  random?: () => number;
};

export type ComposeResult = {
  text: string;
  charCount: number;
  picks: Picks;
};

/** 글자수: 공백 포함 문자 수 (한글·이모지도 1자로 센다) */
export function countChars(text: string): number {
  return [...text].length;
}

export function hasPlaceholder(text: string): boolean {
  return text.includes(PLACEHOLDER);
}

/** 화면 강조용: 글을 ○○ 부분과 나머지로 나눈다. */
export function splitByPlaceholder(
  text: string,
): { text: string; placeholder: boolean }[] {
  const parts = text.split(PLACEHOLDER);
  const result: { text: string; placeholder: boolean }[] = [];
  parts.forEach((part, i) => {
    if (part) result.push({ text: part, placeholder: false });
    if (i < parts.length - 1) result.push({ text: PLACEHOLDER, placeholder: true });
  });
  return result;
}

/** [0, n) 범위의 정수. random이 범위를 벗어난 값을 줘도 안전하게 자른다. */
function randomIndex(n: number, random: () => number): number {
  const i = Math.floor(random() * n);
  return Math.min(Math.max(i, 0), n - 1);
}

function pickIndex(n: number, previous: number | undefined, random: () => number) {
  if (n <= 1) return 0;
  const hasPrevious =
    previous !== undefined && Number.isInteger(previous) && previous >= 0 && previous < n;
  if (!hasPrevious) return randomIndex(n, random);
  // 직전 번호를 뺀 n-1개 중에서 고른다.
  const i = randomIndex(n - 1, random);
  return i >= previous ? i + 1 : i;
}

/** 키워드 표시 순서: 카테고리 순서 → 카테고리 안 키워드 순서 → 라벨 → id */
export function sortKeywords<T extends ComposeKeyword>(keywords: T[]): T[] {
  return [...keywords].sort(
    (a, b) =>
      a.categorySortOrder - b.categorySortOrder ||
      a.keywordSortOrder - b.keywordSortOrder ||
      a.label.localeCompare(b.label, "ko") ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
}

/**
 * 키워드마다 템플릿 하나씩 골라 카테고리 순서대로 이어 붙인다.
 * 템플릿이 하나뿐인 키워드는 '다시 뽑기'를 해도 같은 문장이 나온다.
 */
export function composeDraft(
  keywords: ComposeKeyword[],
  options: ComposeOptions = {},
): ComposeResult {
  const random = options.random ?? Math.random;
  const picks: Picks = {};
  const sentences: string[] = [];

  for (const k of sortKeywords(keywords)) {
    const usable = k.sentences.map((s) => s.trim()).filter(Boolean);
    if (usable.length === 0) continue;
    const index = pickIndex(usable.length, options.previousPicks?.[k.id], random);
    picks[k.id] = index;
    sentences.push(usable[index]);
  }

  const text = sentences.join(" ");
  return { text, charCount: countChars(text), picks };
}
