import { SkeletonCard, SkeletonPage } from "@/components/LoadingSkeleton";

export default function Loading() {
  return (
    <SkeletonPage>
      <div className="space-y-3">
        <SkeletonCard className="h-12" />
        <SkeletonCard tone="butter" className="h-24" />
        <div className="h-12 animate-pulse rounded-2xl bg-gray-100" />
        <SkeletonCard tone="butter" className="h-24" />
        <SkeletonCard className="h-96" />
      </div>
    </SkeletonPage>
  );
}
