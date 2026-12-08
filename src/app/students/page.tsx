"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

type Student = {
  id: string;
  class_label: string;
  number: number;
  alias: string;
  /** 저장한 행특 기록이 있는지. 추가·수정 API 응답에는 없으므로 화면에서 채운다. */
  has_record: boolean;
};

type Form = { class_label: string; number: string; alias: string };

const EMPTY_FORM: Form = { class_label: "", number: "", alias: "" };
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

function toPayload(form: Form) {
  return {
    class_label: form.class_label,
    number: form.number.trim() === "" ? NaN : Number(form.number),
    alias: form.alias,
  };
}

/** 추가·수정 직후 화면에 바로 보여주기 위한 임시 정렬. 곧 서버 목록(서버 정렬)으로 바뀐다. */
function sortStudents(list: Student[]) {
  return [...list].sort(
    (a, b) =>
      a.class_label.localeCompare(b.class_label, "ko") || a.number - b.number,
  );
}

/** 정렬된 학생 목록을 반별로 묶는다. 반 순서와 반 안의 번호 순서는 그대로 유지된다. */
function groupByClass(list: Student[]): [string, Student[]][] {
  const groups = new Map<string, Student[]>();
  for (const s of list) {
    const group = groups.get(s.class_label);
    if (group) group.push(s);
    else groups.set(s.class_label, [s]);
  }
  return [...groups.entries()];
}

const inputClass =
  "w-full rounded-md border border-zinc-300 px-3 py-2 text-base text-zinc-900 focus:border-zinc-500 focus:outline-none";

export default function StudentsPage() {
  const router = useRouter();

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

  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Form>(EMPTY_FORM);
  // 처리 중인 학생 id 모음. 여러 행을 동시에 저장·삭제해도 서로의 상태를 풀지 않는다.
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [rowError, setRowError] = useState<{
    id: string;
    message: string;
  } | null>(null);

  const [reloadKey, setReloadKey] = useState(0);

  // true면 '조용한 다시 불러오기'(추가·수정·삭제 뒤): 실패해도 지금 목록을 유지한다.
  const silentRef = useRef(false);

  useEffect(() => {
    // 화면을 떠난 뒤 늦게 온 응답, 더 새 요청에 밀린 응답은 무시한다.
    let ignore = false;
    const silent = silentRef.current;
    fetch("/api/students")
      .then(async (res) => {
        if (ignore) return;
        if (!res.ok) {
          const message = await readApiError(
            res,
            "학생 목록을 불러오지 못했습니다.",
          );
          if (!ignore && !silent) setLoadError(message);
          return;
        }
        const body = (await res.json()) as { students: Student[] };
        if (!ignore) setStudents(body.students);
      })
      .catch(() => {
        if (!ignore && !silent) setLoadError(NETWORK_ERROR);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [reloadKey, readApiError]);

  function markBusy(id: string, busy: boolean) {
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  /** 서버 목록을 조용히 다시 불러온다(로딩 문구 없이). 반 순서를 서버 정렬과 맞추기 위함. */
  function refreshFromServer() {
    silentRef.current = true;
    setReloadKey((k) => k + 1);
  }

  function retryLoad() {
    silentRef.current = false;
    setLoading(true);
    setLoadError(null);
    setReloadKey((k) => k + 1);
  }

  async function handleAdd(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAdding(true);
    setAddError(null);
    try {
      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPayload(form)),
      });
      if (!res.ok) {
        setAddError(await readApiError(res, "학생을 추가하지 못했습니다."));
        return;
      }
      const { student } = (await res.json()) as {
        student: Omit<Student, "has_record">;
      };
      setStudents((prev) =>
        sortStudents([...prev, { ...student, has_record: false }]),
      );
      refreshFromServer();
      // 같은 반 학생을 이어서 입력하기 쉽게: 반은 남기고 번호는 다음 번호로
      setForm({
        class_label: student.class_label,
        number: student.number < 60 ? String(student.number + 1) : "",
        alias: "",
      });
    } catch {
      setAddError(NETWORK_ERROR);
    } finally {
      setAdding(false);
    }
  }

  function startEdit(s: Student) {
    setEditingId(s.id);
    setEditForm({
      class_label: s.class_label,
      number: String(s.number),
      alias: s.alias,
    });
    setRowError(null);
  }

  async function handleSave(id: string) {
    markBusy(id, true);
    setRowError(null);
    try {
      const res = await fetch(`/api/students/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPayload(editForm)),
      });
      if (!res.ok) {
        setRowError({
          id,
          message: await readApiError(res, "수정하지 못했습니다."),
        });
        return;
      }
      const { student } = (await res.json()) as {
        student: Omit<Student, "has_record">;
      };
      setStudents((prev) =>
        sortStudents(prev.map((s) => (s.id === id ? { ...s, ...student } : s))),
      );
      refreshFromServer();
      // 저장하는 동안 다른 학생을 수정하기 시작했다면 그 편집창은 닫지 않는다.
      setEditingId((cur) => (cur === id ? null : cur));
    } catch {
      setRowError({ id, message: NETWORK_ERROR });
    } finally {
      markBusy(id, false);
    }
  }

  async function handleDelete(s: Student) {
    const ok = window.confirm(
      `${s.class_label} ${s.number}번 ${s.alias} 학생을 삭제할까요?\n이 학생에게 작성한 행특 기록도 함께 삭제됩니다.`,
    );
    if (!ok) return;
    markBusy(s.id, true);
    setRowError(null);
    try {
      const res = await fetch(`/api/students/${s.id}`, { method: "DELETE" });
      if (!res.ok) {
        setRowError({
          id: s.id,
          message: await readApiError(res, "삭제하지 못했습니다."),
        });
        return;
      }
      setStudents((prev) => prev.filter((x) => x.id !== s.id));
      // 진행 중이던 다시 불러오기의 (삭제 전) 응답이 학생을 되살리지 않도록 최신 목록으로 맞춘다.
      refreshFromServer();
    } catch {
      setRowError({ id: s.id, message: NETWORK_ERROR });
    } finally {
      markBusy(s.id, false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
      <h1 className="text-xl font-bold text-zinc-900">학생 목록</h1>

      {/* 학생 추가 */}
      <section className="mt-4 rounded-lg border border-zinc-200 bg-white p-4">
        <h2 className="text-base font-semibold text-zinc-900">학생 추가</h2>
        <p className="mt-1 text-xs text-zinc-500">
          개인정보 보호를 위해 실명 대신 가명이나 이니셜을 입력해 주세요.
        </p>
        <form
          onSubmit={handleAdd}
          className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-[1fr_6rem_1fr_auto] sm:items-end"
          noValidate
        >
          <label className="flex flex-col gap-1 text-sm text-zinc-700">
            반
            <input
              className={inputClass}
              placeholder="예: 3-2"
              maxLength={20}
              value={form.class_label}
              onChange={(e) =>
                setForm({ ...form, class_label: e.target.value })
              }
            />
          </label>
          <label className="flex flex-col gap-1 text-sm text-zinc-700">
            번호
            <input
              className={inputClass}
              type="number"
              inputMode="numeric"
              min={1}
              max={60}
              value={form.number}
              onChange={(e) => setForm({ ...form, number: e.target.value })}
            />
          </label>
          <label className="col-span-2 flex flex-col gap-1 text-sm text-zinc-700 sm:col-span-1">
            가명(이니셜)
            <input
              className={inputClass}
              placeholder="예: 김OO, ㄱㅁ"
              maxLength={10}
              value={form.alias}
              onChange={(e) => setForm({ ...form, alias: e.target.value })}
            />
          </label>
          <button
            type="submit"
            disabled={adding}
            className="col-span-2 rounded-md bg-zinc-900 px-4 py-2 text-base font-medium text-white hover:bg-zinc-700 disabled:opacity-50 sm:col-span-1"
          >
            {adding ? "추가 중…" : "추가"}
          </button>
        </form>
        {addError && (
          <p
            role="alert"
            className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {addError}
          </p>
        )}
      </section>

      {/* 학생 목록 */}
      <section className="mt-6">
        {loading ? (
          <p className="py-8 text-center text-sm text-zinc-500">
            학생 목록을 불러오는 중입니다…
          </p>
        ) : loadError ? (
          <div
            role="alert"
            className="rounded-md bg-red-50 px-3 py-4 text-center text-sm text-red-700"
          >
            <p>{loadError}</p>
            <button
              type="button"
              onClick={retryLoad}
              className="mt-2 rounded-md border border-red-300 px-3 py-1 text-sm hover:bg-red-100"
            >
              다시 시도
            </button>
          </div>
        ) : students.length === 0 ? (
          <p className="rounded-md border border-dashed border-zinc-300 py-8 text-center text-sm text-zinc-500">
            아직 등록한 학생이 없습니다. 위에서 학생을 추가해 주세요.
          </p>
        ) : (
          <div className="flex flex-col gap-5">
            {groupByClass(students).map(([classLabel, list]) => (
              <section key={classLabel} aria-label={`${classLabel} 학생`}>
                <h2 className="mb-2 text-base font-semibold text-zinc-900">
                  {classLabel}{" "}
                  <span className="text-sm font-normal text-zinc-500">
                    · {list.length}명
                  </span>
                </h2>
                <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
                  {list.map((s) => {
                    const busy = busyIds.has(s.id);
                    const editing = editingId === s.id;
                    return (
                      <li key={s.id} className="px-4 py-3">
                        {editing ? (
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_5rem_1fr_auto] sm:items-center">
                            <input
                              aria-label="반"
                              className={inputClass}
                              maxLength={20}
                              value={editForm.class_label}
                              onChange={(e) =>
                                setEditForm({
                                  ...editForm,
                                  class_label: e.target.value,
                                })
                              }
                            />
                            <input
                              aria-label="번호"
                              className={inputClass}
                              type="number"
                              inputMode="numeric"
                              min={1}
                              max={60}
                              value={editForm.number}
                              onChange={(e) =>
                                setEditForm({
                                  ...editForm,
                                  number: e.target.value,
                                })
                              }
                            />
                            <input
                              aria-label="가명"
                              className={`${inputClass} col-span-2 sm:col-span-1`}
                              maxLength={10}
                              value={editForm.alias}
                              onChange={(e) =>
                                setEditForm({
                                  ...editForm,
                                  alias: e.target.value,
                                })
                              }
                            />
                            <div className="col-span-2 flex gap-2 sm:col-span-1">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleSave(s.id)}
                                className="flex-1 rounded-md bg-zinc-900 px-3 py-2 text-sm text-white hover:bg-zinc-700 disabled:opacity-50"
                              >
                                {busy ? "저장 중…" : "저장"}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setEditingId(null);
                                  setRowError(null);
                                }}
                                className="flex-1 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-100 disabled:opacity-50"
                              >
                                취소
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-3">
                            <Link
                              href={`/students/${s.id}`}
                              className="flex min-w-0 items-center gap-2 rounded-md py-1 text-base text-zinc-900 hover:underline"
                            >
                              <span className="truncate">
                                <span className="font-medium">{s.number}번</span>{" "}
                                {s.alias}
                              </span>
                              {s.has_record ? (
                                <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
                                  작성 완료
                                </span>
                              ) : (
                                <span className="shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">
                                  미작성
                                </span>
                              )}
                            </Link>
                            <div className="flex shrink-0 gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => startEdit(s)}
                                className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-100 disabled:opacity-50"
                              >
                                수정
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDelete(s)}
                                className="rounded-md border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
                              >
                                {busy ? "삭제 중…" : "삭제"}
                              </button>
                            </div>
                          </div>
                        )}
                        {rowError?.id === s.id && (
                          <p role="alert" className="mt-2 text-sm text-red-700">
                            {rowError.message}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
