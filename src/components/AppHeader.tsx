import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import LogoutButton from "./LogoutButton";

/** 로그인 상태일 때만 로그아웃 버튼을 보여준다. 쿠키를 읽으므로 Suspense 안에 둔다. */
async function HeaderAuth() {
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
