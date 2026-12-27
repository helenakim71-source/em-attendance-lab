import { SkeletonCard, SkeletonPage } from "@/components/LoadingSkeleton";

export default function Loading() {
  return (
    <SkeletonPage>
      <SkeletonCard className="mb-4 h-14" />
      <SkeletonCard tone="butter" className="mb-4 h-20" />
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <SkeletonCard key={i} className="h-28" />
        ))}
      </div>
      <SkeletonCard className="mt-3 h-12" />
    </SkeletonPage>
  );
}
