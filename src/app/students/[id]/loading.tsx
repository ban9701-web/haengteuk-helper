// page.tsx의 useParams()는 요청 시점에만 값을 알 수 있어 Suspense 경계가 필요하다(cacheComponents).
// loading.tsx가 그 경계 역할을 하며, 그동안 안내 문구를 보여준다.
export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
      <p className="py-8 text-center text-sm text-zinc-500">
        학생 정보를 불러오는 중입니다…
      </p>
    </main>
  );
}
