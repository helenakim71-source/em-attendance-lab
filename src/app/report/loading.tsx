import { ReportSkeletonContent, SkeletonPage } from "@/components/LoadingSkeleton";

export default function Loading() {
  return (
    <SkeletonPage>
      <ReportSkeletonContent />
    </SkeletonPage>
  );
}
