"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  countChars,
  hasPlaceholder,
  splitByPlaceholder,
  type Picks,
} from "@/lib/compose";
import {
  CHAR_LIMITS,
  DEFAULT_CHAR_LIMIT,
  MAX_CONTENT_CHARS,
  MAX_KEYWORDS,
  PLACEHOLDER_ERROR,
} from "@/lib/validation";

type Student = { id: string; class_label: string; number: number; alias: string };
type Keyword = { id: string; label: string; is_mine: boolean };
type Category = { id: string; name: string; keywords: Keyword[] };
type CharLimit = (typeof CHAR_LIMITS)[number];
type SavedRecord = {
  id: string;
  content: string;
  char_limit: CharLimit;
  created_at: string;
  updated_at: string;
  keyword_ids: string[];
};

const NETWORK_ERROR =
  "서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.";

/** API 오류 응답 { error }에서 안내 문구를 꺼낸다. */
async function readError(res: Response, fallback: string) {
  try {
    const body = await res.json();
    if (typeof body?.error === "string") return body.error as string;
  } catch {
    // 본문이 JSON이 아니면 기본 문구 사용
  }
  return fallback;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/** 불러오기 결과를 한곳에서 다루기 위한 상태 묶음 */
type Loadable<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: T };

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="rounded-md bg-red-50 px-3 py-4 text-center text-sm text-red-700"
    >
      <p>{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-2 rounded-md border border-red-300 px-3 py-1 text-sm hover:bg-red-100"
      >
        다시 시도
      </button>
    </div>
  );
}

export default function StudentRecordPage() {
  const router = useRouter();
  const { id: studentId } = useParams<{ id: string }>();

  /** API 오류 문구를 꺼낸다. 사용 중 로그인이 만료됐으면(401) 로그인 화면으로 보낸다. */
  const readApiError = useCallback(
    async (res: Response, fallback: string) => {
      if (res.status === 401) {
        router.replace("/login");
        router.refresh();
        return "로그인이 만료되었습니다. 로그인 화면으로 이동합니다.";
      }
      return readError(res, fallback);
    },
    [router],
  );

  /** GET 요청 공통: 성공하면 본문, 실패하면 안내 문구 */
  const getJson = useCallback(
    async <T,>(url: string, fallback: string): Promise<Loadable<T>> => {
      try {
        const res = await fetch(url);
        if (!res.ok) {
          return { status: "error", message: await readApiError(res, fallback) };
        }
        return { status: "ready", data: (await res.json()) as T };
      } catch {
        return { status: "error", message: NETWORK_ERROR };
      }
    },
    [readApiError],
  );

  // ---------------- 불러오기: 학생 · 키워드 · 저장 기록 ----------------
  const [student, setStudent] = useState<Loadable<Student>>({ status: "loading" });
  const [categories, setCategories] = useState<Loadable<Category[]>>({
    status: "loading",
  });
  const [records, setRecords] = useState<Loadable<SavedRecord[]>>({
    status: "loading",
  });
  const [studentKey, setStudentKey] = useState(0);
  const [categoriesKey, setCategoriesKey] = useState(0);
  const [recordsKey, setRecordsKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    getJson<{ student: Student }>(
      `/api/students/${studentId}`,
      "학생 정보를 불러오지 못했습니다.",
    ).then((r) => {
      if (ignore) return;
      setStudent(r.status === "ready" ? { status: "ready", data: r.data.student } : r);
    });
    return () => {
      ignore = true;
    };
  }, [studentId, studentKey, getJson]);

  useEffect(() => {
    let ignore = false;
    getJson<{ categories: Category[] }>(
      "/api/categories",
      "키워드 목록을 불러오지 못했습니다.",
    ).then((r) => {
      if (ignore) return;
      setCategories(
        r.status === "ready" ? { status: "ready", data: r.data.categories } : r,
      );
    });
    return () => {
      ignore = true;
    };
  }, [categoriesKey, getJson]);

  useEffect(() => {
    let ignore = false;
    getJson<{ records: SavedRecord[] }>(
      `/api/records?student_id=${encodeURIComponent(studentId)}`,
      "저장한 기록을 불러오지 못했습니다.",
    ).then((r) => {
      if (ignore) return;
      setRecords(r.status === "ready" ? { status: "ready", data: r.data.records } : r);
    });
    return () => {
      ignore = true;
    };
  }, [studentId, recordsKey, getJson]);

  // ---------------- 키워드 선택 ----------------
  const [selected, setSelected] = useState<string[]>([]);

  function toggleKeyword(id: string) {
    setSelected((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length >= MAX_KEYWORDS
          ? prev
          : [...prev, id],
    );
  }

  // ---------------- 문장 초안 · 편집 ----------------
  const [text, setText] = useState("");
  // 마지막으로 만들거나 불러오거나 저장한 내용. 이것과 다르면 '고친 내용이 있음'.
  const [baseline, setBaseline] = useState("");
  const [picks, setPicks] = useState<Picks | null>(null);
  const [charLimit, setCharLimit] = useState<CharLimit>(DEFAULT_CHAR_LIMIT);
  const [composing, setComposing] = useState(false);
  const [composeError, setComposeError] = useState<string | null>(null);

  const dirty = text.trim() !== "" && text !== baseline;
  // 서버(zod)는 앞뒤 공백을 지운 뒤 글자수를 세므로 화면도 같은 기준으로 센다.
  const charCount = countChars(text.trim());
  const overLimit = charCount > charLimit;
  const tooLong = charCount > MAX_CONTENT_CHARS;
  const placeholderLeft = hasPlaceholder(text);
  const placeholderCount = text.split("○○").length - 1;

  function confirmDiscard() {
    return (
      !dirty ||
      window.confirm("직접 고친 내용이 사라집니다. 계속할까요?")
    );
  }

  async function compose(reroll: boolean) {
    if (selected.length === 0 || !confirmDiscard()) return;
    setComposing(true);
    setComposeError(null);
    try {
      const res = await fetch("/api/compose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword_ids: selected,
          ...(reroll && picks ? { previous_picks: picks } : {}),
        }),
      });
      if (!res.ok) {
        setComposeError(await readApiError(res, "문장을 만들지 못했습니다."));
        return;
      }
      const body = (await res.json()) as { text: string; picks: Picks };
      setText(body.text);
      setBaseline(body.text);
      setPicks(body.picks);
      setSaveResult(null);
    } catch {
      setComposeError(NETWORK_ERROR);
    } finally {
      setComposing(false);
    }
  }

  // ---------------- 복사 ----------------
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (copyTimer.current) clearTimeout(copyTimer.current);
  }, []);

  async function copyText() {
    try {
      await navigator.clipboard.writeText(text);
      setCopyMessage("복사했습니다. 나이스에 붙여 넣어 주세요.");
    } catch {
      setCopyMessage("복사하지 못했습니다. 글상자에서 직접 선택해 복사해 주세요.");
    }
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopyMessage(null), 3000);
  }

  // ---------------- 저장 · 불러오기 · 삭제 ----------------
  // 불러온(또는 방금 저장한) 기록 id. 있으면 '이 기록 수정'으로 덮어쓸 수 있다.
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveResult, setSaveResult] = useState<
    { ok: true; message: string } | { ok: false; message: string } | null
  >(null);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const [recordError, setRecordError] = useState<{ id: string; message: string } | null>(
    null,
  );

  const recordList = records.status === "ready" ? records.data : [];
  const editingRecord = recordList.find((r) => r.id === editingId) ?? null;

  async function save(mode: "create" | "update") {
    if (placeholderLeft) {
      setSaveResult({ ok: false, message: PLACEHOLDER_ERROR });
      return;
    }
    setSaving(true);
    setSaveResult(null);
    const payload = { content: text, char_limit: charLimit, keyword_ids: selected };
    try {
      const res =
        mode === "update" && editingId
          ? await fetch(`/api/records/${editingId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            })
          : await fetch("/api/records", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...payload, student_id: studentId }),
            });
      if (!res.ok) {
        // 500은 여러 단계 쓰기 중 일부만 반영됐을 수 있으므로 목록을 서버 기준으로 다시 불러온다.
        if (res.status >= 500) setRecordsKey((k) => k + 1);
        setSaveResult({
          ok: false,
          message: await readApiError(res, "저장하지 못했습니다."),
        });
        return;
      }
      const { record } = (await res.json()) as { record: SavedRecord };
      setRecords((prev) =>
        prev.status === "ready"
          ? {
              status: "ready",
              data: [record, ...prev.data.filter((r) => r.id !== record.id)],
            }
          : prev,
      );
      setEditingId(record.id);
      // 서버가 앞뒤 공백을 정리해 저장하므로 화면도 저장된 내용으로 맞춘다.
      setText(record.content);
      setBaseline(record.content);
      setSaveResult({
        ok: true,
        message: mode === "update" ? "기록을 수정했습니다." : "새 기록으로 저장했습니다.",
      });
    } catch {
      setSaveResult({ ok: false, message: NETWORK_ERROR });
    } finally {
      setSaving(false);
    }
  }

  function loadRecord(r: SavedRecord) {
    if (r.id !== editingId && !confirmDiscard()) return;
    const known = new Set(
      categories.status === "ready"
        ? categories.data.flatMap((c) => c.keywords.map((k) => k.id))
        : r.keyword_ids,
    );
    setText(r.content);
    setBaseline(r.content);
    setCharLimit(r.char_limit);
    setSelected(r.keyword_ids.filter((id) => known.has(id)));
    setPicks(null);
    setEditingId(r.id);
    setSaveResult(null);
    setComposeError(null);
    document.getElementById("draft")?.scrollIntoView({ behavior: "smooth" });
  }

  function startNew() {
    if (!confirmDiscard()) return;
    setText("");
    setBaseline("");
    setPicks(null);
    setSelected([]);
    setEditingId(null);
    setSaveResult(null);
  }

  async function deleteRecord(r: SavedRecord) {
    if (!window.confirm(`${formatDate(r.updated_at)}에 저장한 기록을 삭제할까요?`)) return;
    setDeletingIds((prev) => new Set(prev).add(r.id));
    setRecordError(null);
    try {
      const res = await fetch(`/api/records/${r.id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 404) {
        setRecordError({
          id: r.id,
          message: await readApiError(res, "삭제하지 못했습니다."),
        });
        return;
      }
      setRecords((prev) =>
        prev.status === "ready"
          ? { status: "ready", data: prev.data.filter((x) => x.id !== r.id) }
          : prev,
      );
      // 고치던 기록을 지웠으면 글상자 내용은 남기고 '새 글'로 바꾼다.
      setEditingId((cur) => (cur === r.id ? null : cur));
    } catch {
      setRecordError({ id: r.id, message: NETWORK_ERROR });
    } finally {
      setDeletingIds((prev) => {
        const next = new Set(prev);
        next.delete(r.id);
        return next;
      });
    }
  }

  // ---------------- 화면 ----------------
  if (student.status === "loading") {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        <p className="py-8 text-center text-sm text-zinc-500">
          학생 정보를 불러오는 중입니다…
        </p>
      </main>
    );
  }
  if (student.status === "error") {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        <Link href="/students" className="text-sm text-zinc-600 hover:underline">
          ← 학생 목록
        </Link>
        <div className="mt-4">
          <LoadError
            message={student.message}
            onRetry={() => {
              setStudent({ status: "loading" });
              setStudentKey((k) => k + 1);
            }}
          />
        </div>
      </main>
    );
  }

  const s = student.data;
  const busy = composing || saving;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
      <Link href="/students" className="text-sm text-zinc-600 hover:underline">
        ← 학생 목록
      </Link>
      <h1 className="mt-2 text-xl font-bold text-zinc-900">
        {s.class_label} {s.number}번 {s.alias}
      </h1>
      <p className="mt-1 text-sm text-zinc-500">
        키워드를 고르고 문장을 만든 뒤, 관찰한 내용에 맞게 직접 다듬어 저장해 주세요.
      </p>

      {/* 1. 키워드 선택 */}
      <section className="mt-5 rounded-lg border border-zinc-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-zinc-900">
            1. 키워드 고르기{" "}
            <span
              className={`text-sm font-normal ${selected.length >= MAX_KEYWORDS ? "text-amber-700" : "text-zinc-500"}`}
            >
              {selected.length}/{MAX_KEYWORDS}
            </span>
          </h2>
          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => setSelected([])}
              className="text-sm text-zinc-600 hover:underline"
            >
              선택 모두 해제
            </button>
          )}
        </div>

        <div className="mt-3">
          {categories.status === "loading" ? (
            <p className="py-6 text-center text-sm text-zinc-500">
              키워드를 불러오는 중입니다…
            </p>
          ) : categories.status === "error" ? (
            <LoadError
              message={categories.message}
              onRetry={() => {
                setCategories({ status: "loading" });
                setCategoriesKey((k) => k + 1);
              }}
            />
          ) : categories.data.every((c) => c.keywords.length === 0) ? (
            <p className="rounded-md border border-dashed border-zinc-300 py-6 text-center text-sm text-zinc-500">
              사용할 수 있는 키워드가 없습니다.{" "}
              <Link href="/keywords" className="underline">
                키워드 관리
              </Link>
              에서 추가해 주세요.
            </p>
          ) : (
            <div className="flex flex-col gap-4">
              {categories.data
                .filter((c) => c.keywords.length > 0)
                .map((c) => (
                  <fieldset key={c.id}>
                    <legend className="mb-2 text-sm font-medium text-zinc-700">
                      {c.name}
                    </legend>
                    <div className="flex flex-wrap gap-2">
                      {c.keywords.map((k) => {
                        const on = selected.includes(k.id);
                        const full = !on && selected.length >= MAX_KEYWORDS;
                        return (
                          <button
                            key={k.id}
                            type="button"
                            aria-pressed={on}
                            disabled={full}
                            onClick={() => toggleKeyword(k.id)}
                            className={`rounded-full border px-3 py-1.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                              on
                                ? "border-zinc-900 bg-zinc-900 text-white"
                                : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100"
                            }`}
                          >
                            {on && <span aria-hidden>✓ </span>}
                            {k.label}
                            {k.is_mine && (
                              <span className="ml-1 text-xs opacity-70">(내 것)</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}
            </div>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={selected.length === 0 || busy}
            onClick={() => compose(false)}
            className="rounded-md bg-zinc-900 px-4 py-2 text-base font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
          >
            {composing ? "만드는 중…" : "문장 만들기"}
          </button>
          <button
            type="button"
            disabled={selected.length === 0 || !picks || busy}
            onClick={() => compose(true)}
            title={!picks ? "먼저 '문장 만들기'를 눌러 주세요." : undefined}
            className="rounded-md border border-zinc-300 px-4 py-2 text-base text-zinc-800 hover:bg-zinc-100 disabled:opacity-50"
          >
            다시 뽑기
          </button>
        </div>
        {selected.length === 0 && (
          <p className="mt-2 text-xs text-zinc-500">키워드를 1개 이상 골라 주세요.</p>
        )}
        {composeError && (
          <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {composeError}
          </p>
        )}
      </section>

      {/* 2. 편집 · 저장 */}
      <section
        id="draft"
        className="mt-5 scroll-mt-4 rounded-lg border border-zinc-200 bg-white p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-zinc-900">2. 다듬고 저장하기</h2>
          <label className="flex items-center gap-2 text-sm text-zinc-700">
            글자수 제한
            <select
              value={charLimit}
              onChange={(e) => setCharLimit(Number(e.target.value) as CharLimit)}
              className="rounded-md border border-zinc-300 px-2 py-1 text-sm"
            >
              {CHAR_LIMITS.map((n) => (
                <option key={n} value={n}>
                  {n}자
                </option>
              ))}
            </select>
          </label>
        </div>

        {editingRecord && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md bg-blue-50 px-3 py-2 text-sm text-blue-800">
            <span>
              {formatDate(editingRecord.updated_at)}에 저장한 기록을 고치는 중입니다.
            </span>
            <button type="button" onClick={startNew} className="underline">
              새 글 쓰기
            </button>
          </div>
        )}

        <label htmlFor="draft-text" className="sr-only">
          행동특성 및 종합의견
        </label>
        <textarea
          id="draft-text"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setSaveResult(null);
          }}
          rows={8}
          placeholder="키워드를 고르고 '문장 만들기'를 누르면 초안이 여기에 나타납니다. 직접 입력해도 됩니다."
          className={`mt-3 w-full resize-y rounded-md border px-3 py-2 text-base leading-relaxed text-zinc-900 focus:outline-none ${
            overLimit || tooLong
              ? "border-red-400 focus:border-red-500"
              : placeholderLeft
                ? "border-amber-400 focus:border-amber-500"
                : "border-zinc-300 focus:border-zinc-500"
          }`}
        />

        <div className="mt-1 flex flex-wrap items-start justify-between gap-x-3 gap-y-1 text-sm">
          <p aria-live="polite" className={overLimit || tooLong ? "font-semibold text-red-600" : "text-zinc-600"}>
            {charCount} / {charLimit}자
            <span className="font-normal text-zinc-400"> (공백 포함)</span>
          </p>
          {tooLong ? (
            <p className="text-red-600">
              {MAX_CONTENT_CHARS}자를 넘으면 저장할 수 없습니다.
            </p>
          ) : overLimit ? (
            <p className="text-red-600">
              제한보다 {charCount - charLimit}자 많습니다. 저장은 되지만 나이스에 넣기 전에 줄여 주세요.
            </p>
          ) : null}
        </div>

        {placeholderLeft && (
          <div
            role="status"
            className="mt-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
          >
            <p className="font-medium">
              ○○ 부분 {placeholderCount}곳을 관찰한 상황으로 채워야 저장할 수 있습니다.
            </p>
            <p className="mt-2 whitespace-pre-wrap break-words leading-relaxed text-zinc-800">
              {splitByPlaceholder(text).map((part, i) =>
                part.placeholder ? (
                  <mark key={i} className="rounded bg-amber-300 px-0.5 font-semibold text-zinc-900">
                    {part.text}
                  </mark>
                ) : (
                  <span key={i}>{part.text}</span>
                ),
              )}
            </p>
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={text.trim() === ""}
            onClick={copyText}
            className="flex-1 rounded-md border border-zinc-300 px-4 py-2 text-base text-zinc-800 hover:bg-zinc-100 disabled:opacity-50 sm:flex-none"
          >
            복사
          </button>
          {editingId ? (
            <>
              <button
                type="button"
                disabled={text.trim() === "" || tooLong || busy}
                onClick={() => save("update")}
                className="flex-1 rounded-md bg-zinc-900 px-4 py-2 text-base font-medium text-white hover:bg-zinc-700 disabled:opacity-50 sm:flex-none"
              >
                {saving ? "저장 중…" : "이 기록 수정"}
              </button>
              <button
                type="button"
                disabled={text.trim() === "" || tooLong || busy}
                onClick={() => save("create")}
                className="flex-1 rounded-md border border-zinc-900 px-4 py-2 text-base font-medium text-zinc-900 hover:bg-zinc-100 disabled:opacity-50 sm:flex-none"
              >
                새로 저장
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={text.trim() === "" || tooLong || busy}
              onClick={() => save("create")}
              className="flex-1 rounded-md bg-zinc-900 px-4 py-2 text-base font-medium text-white hover:bg-zinc-700 disabled:opacity-50 sm:flex-none"
            >
              {saving ? "저장 중…" : "저장"}
            </button>
          )}
        </div>
        {copyMessage && (
          <p role="status" className="mt-2 text-sm text-zinc-600">
            {copyMessage}
          </p>
        )}
        {saveResult && (
          <p
            role={saveResult.ok ? "status" : "alert"}
            className={`mt-3 rounded-md px-3 py-2 text-sm ${
              saveResult.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"
            }`}
          >
            {saveResult.message}
          </p>
        )}
      </section>

      {/* 3. 저장한 기록 */}
      <section className="mt-6">
        <h2 className="mb-2 text-base font-semibold text-zinc-900">
          저장한 기록
          {records.status === "ready" && records.data.length > 0 && (
            <span className="text-sm font-normal text-zinc-500"> · {records.data.length}개</span>
          )}
        </h2>
        {records.status === "loading" ? (
          <p className="py-6 text-center text-sm text-zinc-500">
            저장한 기록을 불러오는 중입니다…
          </p>
        ) : records.status === "error" ? (
          <LoadError
            message={records.message}
            onRetry={() => {
              setRecords({ status: "loading" });
              setRecordsKey((k) => k + 1);
            }}
          />
        ) : records.data.length === 0 ? (
          <p className="rounded-md border border-dashed border-zinc-300 py-6 text-center text-sm text-zinc-500">
            아직 저장한 기록이 없습니다.
          </p>
        ) : (
          <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
            {records.data.map((r) => {
              const count = countChars(r.content);
              const deleting = deletingIds.has(r.id);
              const current = r.id === editingId;
              return (
                <li key={r.id} className={`px-4 py-3 ${current ? "bg-blue-50" : ""}`}>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500">
                    <span>{formatDate(r.updated_at)}</span>
                    <span className={count > r.char_limit ? "font-semibold text-red-600" : ""}>
                      {count} / {r.char_limit}자
                    </span>
                    {current && (
                      <span className="rounded-full bg-blue-100 px-2 py-0.5 font-medium text-blue-800">
                        고치는 중
                      </span>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 break-words text-sm text-zinc-800">
                    {r.content}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => loadRecord(r)}
                      className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-100 disabled:opacity-50"
                    >
                      불러와서 수정
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => deleteRecord(r)}
                      className="rounded-md border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      {deleting ? "삭제 중…" : "삭제"}
                    </button>
                  </div>
                  {recordError?.id === r.id && (
                    <p role="alert" className="mt-2 text-sm text-red-700">
                      {recordError.message}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
