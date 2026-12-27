import { SkeletonCard, SkeletonPage } from "@/components/LoadingSkeleton";

export default function Loading() {
  return (
    <SkeletonPage>
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <SkeletonCard key={i} className="h-32" />
        ))}
        <SkeletonCard className="h-40" />
      </div>
    </SkeletonPage>
  );
}
