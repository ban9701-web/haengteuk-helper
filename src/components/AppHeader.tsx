import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import LogoutButton from "./LogoutButton";

/** 로그인 상태일 때만 로그아웃 버튼을 보여준다. 쿠키를 읽으므로 Suspense 안에 둔다. */
async function HeaderAuth() {
  // Cache Components + Partial Prefetching에서는 쿠키를 읽는 부분도 App Shell로 미리 렌더링된다.
  // getUser()는 내부에서 Date.now()로 토큰 만료를 확인하므로, 실제 요청 때만 실행되도록 여기서 멈춘다.
  // ("use cache: private"로 캐시하면 로그아웃 직후에도 버튼이 남을 수 있어 쓰지 않는다.)
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? <LogoutButton /> : null;
}

export default function AppHeader() {
  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-3 px-4">
        {/* 로그인하지 않았으면 proxy가 /login으로 보낸다 */}
        <Link href="/students" className="min-w-0 truncate text-lg font-bold text-zinc-900">
          행특 도우미
        </Link>
        <Suspense fallback={null}>
          <HeaderAuth />
        </Suspense>
      </div>
    </header>
  );
}
