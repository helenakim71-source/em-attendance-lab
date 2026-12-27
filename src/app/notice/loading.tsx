import { SkeletonCard, SkeletonPage } from "@/components/LoadingSkeleton";

export default function Loading() {
  return (
    <SkeletonPage>
      <div className="space-y-3">
        <SkeletonCard tone="butter" className="h-40" />
        <SkeletonCard className="h-40" />
        <SkeletonCard className="h-11" />
        <SkeletonCard className="h-24" />
      </div>
    </SkeletonPage>
  );
}
