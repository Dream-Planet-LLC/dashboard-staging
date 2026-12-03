import { salesOutlineButton } from "./SalesPrimitives";
import { CatalogSkeleton, CatalogSkeletonVariant } from "./CatalogSkeleton";

export function CatalogRequestState({ loading, error, retry, skeleton, loadingLabel = "Loading…", compact = false }: { loading?: boolean; error?: string; retry?: () => void; skeleton?: CatalogSkeletonVariant; loadingLabel?: string; compact?: boolean }) {
  if (loading && skeleton) return <CatalogSkeleton variant={skeleton} label={loadingLabel} />;
  if (loading) return <div role="status" className={`flex items-center gap-2 text-[#808080] ${compact ? "py-2" : "justify-center py-4"}`}><span aria-hidden="true" className="h-4 w-4 rounded-full border-2 border-[#E4E4E4] border-t-[#808080] motion-safe:animate-spin" />{loadingLabel}</div>;
  if (!error) return null;
  return <div role="alert" className="my-4 rounded-lg bg-[#FFF1F0] p-4 text-[#C83532]"><p>{error}</p>{retry && <button type="button" className={`${salesOutlineButton} mt-3`} onClick={retry}>Try again</button>}</div>;
}
