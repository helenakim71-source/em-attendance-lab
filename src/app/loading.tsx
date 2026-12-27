import { SkeletonCard, SkeletonLine, SkeletonPage } from "@/components/LoadingSkeleton";

export default function Loading() {
  return (
    <SkeletonPage>
      <SkeletonCard tone="butter" className="h-28" />
      <SkeletonCard className="mt-3 h-16" />
      <div className="mt-4 flex items-center justify-between">
        <SkeletonLine className="h-5 w-16" />
        <div className="h-9 w-24 animate-pulse rounded-xl border border-gray-200 bg-white" />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonCard key={i} className="h-[132px]" />
        ))}
      </div>
    </SkeletonPage>
  );
}
