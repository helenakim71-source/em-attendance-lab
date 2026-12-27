import { OfferingSkeletonContent, SkeletonPage } from "@/components/LoadingSkeleton";

export default function Loading() {
  return (
    <SkeletonPage>
      <OfferingSkeletonContent />
    </SkeletonPage>
  );
}
