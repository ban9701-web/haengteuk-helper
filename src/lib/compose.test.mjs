// compose.ts 테스트. 실행: npm test (Node 내장 테스트 러너, 추가 라이브러리 없음)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  composeDraft,
  countChars,
  hasPlaceholder,
  splitByPlaceholder,
} from "./compose.ts";

const kw = (id, cat, ord, sentences) => ({
  id,
  label: id,
  categorySortOrder: cat,
  keywordSortOrder: ord,
  sentences,
});

const fixed = (v) => () => v;

test("카테고리 순서 → 키워드 순서로 이어 붙인다", () => {
  const result = composeDraft(
    [
      kw("c", 2, 1, ["셋째임."]),
      kw("a", 1, 2, ["둘째임."]),
      kw("b", 1, 1, ["첫째임."]),
    ],
    { random: fixed(0) },
  );
  assert.equal(result.text, "첫째임. 둘째임. 셋째임.");
  assert.equal(result.charCount, countChars(result.text));
  assert.deepEqual(result.picks, { a: 0, b: 0, c: 0 });
});

test("다시 뽑기는 템플릿이 2개 이상이면 직전과 다른 템플릿을 고른다", () => {
  const keywords = [kw("a", 1, 1, ["가함.", "나함.", "다함."])];
  for (const prev of [0, 1, 2]) {
    for (const r of [0, 0.4, 0.99]) {
      const { picks } = composeDraft(keywords, {
        previousPicks: { a: prev },
        random: fixed(r),
      });
      assert.notEqual(picks.a, prev);
      assert.ok(picks.a >= 0 && picks.a < 3);
    }
  }
});

test("템플릿이 하나뿐이면 다시 뽑아도 같은 문장", () => {
  const result = composeDraft([kw("a", 1, 1, ["하나뿐임."])], {
    previousPicks: { a: 0 },
    random: fixed(0.5),
  });
  assert.equal(result.text, "하나뿐임.");
});

test("직전 번호가 범위를 벗어나면 무시하고 새로 고른다", () => {
  const { picks } = composeDraft([kw("a", 1, 1, ["가함.", "나함."])], {
    previousPicks: { a: 7 },
    random: fixed(0.99),
  });
  assert.equal(picks.a, 1);
});

test("random이 1을 돌려줘도 범위를 넘지 않는다", () => {
  const { picks } = composeDraft([kw("a", 1, 1, ["가함.", "나함."])], {
    random: fixed(1),
  });
  assert.equal(picks.a, 1);
});

test("글자수는 공백 포함 문자 수", () => {
  assert.equal(countChars("성실함. 집중함."), 9);
  assert.equal(countChars(""), 0);
});

test("○○ 찾기와 강조용 나누기", () => {
  const text = "○○ 시간에 집중함. 처음에는 ○○을 어려워함.";
  assert.equal(hasPlaceholder(text), true);
  assert.equal(hasPlaceholder("다 채움."), false);
  const parts = splitByPlaceholder(text);
  assert.equal(parts.filter((p) => p.placeholder).length, 2);
  assert.equal(parts.map((p) => p.text).join(""), text);
});
