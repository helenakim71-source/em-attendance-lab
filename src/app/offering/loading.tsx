import { SkeletonCard, SkeletonPage } from "@/components/LoadingSkeleton";

export default function Loading() {
  return (
    <SkeletonPage>
      <SkeletonCard className="mb-4 h-14" />
      <div className="space-y-3">
        <SkeletonCard className="h-[70px]" />
        <SkeletonCard tone="butter" className="h-44" />
        <SkeletonCard className="h-72" />
      </div>
    </SkeletonPage>
  );
}
