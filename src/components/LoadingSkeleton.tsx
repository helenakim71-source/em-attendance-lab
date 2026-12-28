/** 로딩 화면 공용 뼈대 — AppHeader 자리와 콘텐츠 자리를 같은 높이로 표시해 화면이 튀지 않게 해요. */

export const SKELETON_MAIN_CLASS = "mx-auto w-full max-w-lg flex-1 px-4 pb-28 pt-4";

function StatusText() {
  return (
    <span role="status" className="sr-only">
      불러오는 중…
    </span>
  );
}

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
      <main className={SKELETON_MAIN_CLASS}>
        <StatusText />
        {children}
      </main>
    </div>
  );
}

/** AppHeader를 이미 그린 화면에서 본문만 스켈레톤으로 바꿀 때 (주일·연도 이동) */
export function SkeletonMain({ children }: { children: React.ReactNode }) {
  return (
    <main className={SKELETON_MAIN_CLASS}>
      <StatusText />
      {children}
    </main>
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

/** 반 출석 화면 본문 뼈대 (주일 선택기 · 출석 요약 · 학생 카드) */
export function GroupSkeletonContent() {
  return (
    <>
      <SkeletonCard className="mb-4 h-14" />
      <SkeletonCard tone="butter" className="mb-4 h-20" />
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <SkeletonCard key={i} className="h-28" />
        ))}
      </div>
      <SkeletonCard className="mt-3 h-12" />
    </>
  );
}

/** 헌금 화면 본문 뼈대 (주일 선택기 · 출석 요약 1줄 · 헌금 입력 · 차트) */
export function OfferingSkeletonContent() {
  return (
    <>
      <SkeletonCard className="mb-4 h-14" />
      <div className="space-y-3">
        <SkeletonCard className="h-[70px]" />
        <SkeletonCard tone="butter" className="h-44" />
        <SkeletonCard className="h-72" />
      </div>
    </>
  );
}

/** 리포트 화면 본문 뼈대 (연도 칩 · 요약 카드 · 탭 · 표) */
export function ReportSkeletonContent() {
  return (
    <div className="space-y-3">
      <SkeletonCard className="h-12" />
      <SkeletonCard className="h-14" />
      <SkeletonCard tone="butter" className="h-24" />
      <div className="h-12 animate-pulse rounded-2xl bg-gray-100" />
      <SkeletonCard className="h-24" />
      <SkeletonCard className="h-72" />
    </div>
  );
}
