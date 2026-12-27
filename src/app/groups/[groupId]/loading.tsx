import { GroupSkeletonContent, SkeletonPage } from "@/components/LoadingSkeleton";

export default function Loading() {
  return (
    <SkeletonPage>
      <GroupSkeletonContent />
    </SkeletonPage>
  );
}
