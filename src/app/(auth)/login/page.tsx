"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { toKoreanAuthError } from "@/lib/auth-errors";

type Mode = "login" | "signup";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 6;

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setNotice(null);
  }

  function validate(): string | null {
    if (!EMAIL_PATTERN.test(email.trim())) {
      return "이메일 주소 형식이 올바르지 않습니다.";
    }
    if (password.length < MIN_PASSWORD) {
      return `비밀번호는 ${MIN_PASSWORD}자 이상이어야 합니다.`;
    }
    return null;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const invalid = validate();
    if (invalid) {
      setError(invalid);
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const credentials = { email: email.trim(), password };

    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword(credentials);
        if (error) {
          setError(toKoreanAuthError(error));
          return;
        }
        router.replace("/students");
        router.refresh();
        return;
      }

      const { data, error } = await supabase.auth.signUp(credentials);
      if (error) {
        setError(toKoreanAuthError(error));
        return;
      }
      // 이메일 인증이 켜져 있으면 이미 가입된 이메일도 오류 없이
      // identities가 빈 배열로 돌아온다.
      if (data.user && data.user.identities?.length === 0) {
        setError("이미 가입된 이메일입니다. 로그인해 주세요.");
        return;
      }
      if (data.session) {
        // 이메일 인증이 꺼져 있으면 바로 로그인된다.
        router.replace("/students");
        router.refresh();
        return;
      }
      // 이메일 인증이 켜져 있는 경우
      setNotice(
        "가입 확인 메일을 보냈습니다. 메일의 링크를 누른 뒤 로그인해 주세요.",
      );
      setMode("login");
      setPassword("");
    } catch (err) {
      setError(toKoreanAuthError(err));
    } finally {
      setLoading(false);
    }
  }

  const tabClass = (active: boolean) =>
    `flex-1 rounded-md py-2 text-sm font-medium ${
      active ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500"
    }`;

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col px-4 py-10">
      <h1 className="mb-1 text-2xl font-bold text-zinc-900">
        {mode === "login" ? "로그인" : "회원가입"}
      </h1>
      <p className="mb-6 text-sm text-zinc-600">
        행동특성 및 종합의견 초안을 만드는 교사용 도구입니다.
      </p>

      <div className="mb-6 flex gap-1 rounded-lg bg-zinc-100 p-1" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "login"}
          className={tabClass(mode === "login")}
          onClick={() => switchMode("login")}
        >
          로그인
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signup"}
          className={tabClass(mode === "signup")}
          onClick={() => switchMode("signup")}
        >
          회원가입
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <label className="flex flex-col gap-1 text-sm text-zinc-700">
          이메일
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-md border border-zinc-300 px-3 py-2 text-base text-zinc-900 focus:border-zinc-500 focus:outline-none"
            required
          />
        </label>
        <label className="flex flex-col gap-1 text-sm text-zinc-700">
          비밀번호
          <input
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-md border border-zinc-300 px-3 py-2 text-base text-zinc-900 focus:border-zinc-500 focus:outline-none"
            required
            minLength={MIN_PASSWORD}
          />
          {mode === "signup" && (
            <span className="text-xs text-zinc-500">
              {MIN_PASSWORD}자 이상 입력해 주세요.
            </span>
          )}
        </label>

        {error && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">
            {notice}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="rounded-md bg-zinc-900 py-2.5 text-base font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
        >
          {loading ? "처리 중…" : mode === "login" ? "로그인" : "회원가입"}
        </button>
      </form>
    </main>
  );
}
