"use client";

import { ListingVariant } from "@/types/listings";
import { useCatalogQuery } from "@/hooks/useCatalogQuery";
import { packageSummary, shippingPackagesApi } from "@/lib/shippingPackagesApi";
import { resolvePackagingPreset } from "@/lib/packagingPresets";
import { packagingPresets } from "@/constants/packaging";
import { DesignIcon } from "./DesignIcon";
import { CatalogRequestState } from "./CatalogRequestState";

function useSelectedPackages(variants: ListingVariant[]) {
  const ids = Array.from(new Set(variants.flatMap(variant => variant.packageId != null ? [variant.packageId] : [])));
  const query = useCatalogQuery(`selected-listing-packages-${ids.join(",")}`, signal => ids.length ? shippingPackagesApi.all(signal) : Promise.resolve([]));
  const groups = ids.map(id => ({ id, count: variants.filter(variant => variant.packageId === id).length, record: query.data?.find(record => record.id === id) }));
  return { ...query, groups, missingCount: variants.filter(variant => variant.packageId == null).length };
}

export function ListingPackageDetails({ variants, loading, error }: { variants: ListingVariant[]; loading?: boolean; error?: string }) {
  const packages = useSelectedPackages(variants);
  if (loading || packages.loading) return <span className="font-normal text-[#808080]">Loading packaging…</span>;
  if (error) return <span className="font-normal text-[#808080]">Unable to load packaging.</span>;
  if (packages.error) return <CatalogRequestState error={packages.error} retry={packages.reload} compact />;
  if (!packages.groups.length) return <span>Not set</span>;
  const multiple = packages.groups.length > 1;
  return <div className="space-y-2">{packages.groups.map(group => <p key={group.id}>{group.record ? `${multiple ? group.record.name + ": " : ""}${packageSummary(group.record)}` : `Package #${group.id} is unavailable`}{multiple && <span className="block text-xs font-normal text-[#808080]">{group.count} {group.count === 1 ? "variant" : "variants"}</span>}</p>)}{packages.missingCount > 0 && <p className="text-xs font-normal text-[#808080]">{packages.missingCount} {packages.missingCount === 1 ? "variant has" : "variants have"} no packaging.</p>}</div>;
}

export function ListingPackageSummary({ variants, onOpen, disabled }: { variants: ListingVariant[]; onOpen: () => void; disabled?: boolean }) {
  const packages = useSelectedPackages(variants);
  return <section aria-label="Packaging" className="space-y-3 rounded-lg bg-[#F7F7F7] p-4">
    <h2 className="font-medium leading-5">Packaging</h2>
    {packages.groups.length ? packages.groups.map(group => {
      const preset = group.record && packagingPresets.find(preset => resolvePackagingPreset([group.record!], preset));
      return <button type="button" key={group.id} disabled={disabled} onClick={onOpen} aria-label={`Edit packaging for ${group.record?.name || "package " + group.id}`} className="flex min-h-[66px] w-full items-center gap-2.5 rounded-md border border-[#E4E4E4] bg-white p-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#F75803]">
        <img src={preset?.image || "/images/packaging/custom-package.png"} alt="" className="h-11 w-14 shrink-0 object-contain" />
        <span className="min-w-0 flex-1"><span className="block font-medium leading-5">{group.record?.name || `Package #${group.id}`}</span><span className="mt-0.5 block break-words text-xs leading-4 text-[#808080]">{packages.loading ? "Loading packaging…" : group.record ? `${group.record.length} × ${group.record.width} × ${group.record.height} ${group.record.size_unit}` : "Saved packaging unavailable"}</span>{packages.groups.length > 1 && <span className="mt-0.5 block text-xs text-[#808080]">{group.count} {group.count === 1 ? "variant" : "variants"}</span>}</span>
        <DesignIcon name="packaging-chevron" size={24} />
      </button>;
    }) : <button type="button" disabled={disabled} onClick={onOpen} aria-label="Select packaging" className="flex min-h-[66px] w-full items-center gap-2.5 rounded-md border border-[#E4E4E4] bg-white p-2.5 text-left"><img src="/images/packaging/custom-package.png" alt="" className="h-11 w-14 object-contain" /><span className="min-w-0 flex-1">Select packaging</span><DesignIcon name="packaging-chevron" size={24} /></button>}
    <CatalogRequestState error={packages.error} retry={packages.reload} compact />
    {packages.missingCount > 0 && packages.groups.length > 0 && <p className="text-xs text-[#808080]">Packaging is not set for {packages.missingCount} {packages.missingCount === 1 ? "variant" : "variants"}.</p>}
  </section>;
}
