/** 로딩 화면 공용 뼈대 — AppHeader 자리와 콘텐츠 자리를 같은 높이로 표시해 화면이 튀지 않게 해요. */

export function SkeletonPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col bg-[#FDFCF9]">
      <header className="sticky top-0 z-40 border-b border-gray-200 bg-[#FDFCF9]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-lg items-center gap-3 px-4 py-4">
          <div className="min-w-0 flex-1">
            <div className="h-3 w-20 animate-pulse rounded bg-butter-200/80" />
            <div className="mt-1.5 h-6 w-24 animate-pulse rounded bg-gray-200" />
            <div className="mt-1.5 h-3.5 w-36 animate-pulse rounded bg-gray-100" />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-28 pt-4">
        <span role="status" className="sr-only">
          불러오는 중…
        </span>
        {children}
      </main>
    </div>
  );
}

export function SkeletonLine({ className = "h-4 w-full" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-gray-100 ${className}`} />;
}

export function SkeletonCard({
  className = "h-20 w-full",
  tone = "white",
}: {
  className?: string;
  tone?: "white" | "butter";
}) {
  return (
    <div
      className={`animate-pulse rounded-2xl border ${
        tone === "butter" ? "border-butter-200 bg-butter-100" : "border-gray-200 bg-white"
      } ${className}`}
    />
  );
}
