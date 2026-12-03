"use client";

import ListingDetail from "@/components/sales/ListingDetail";
import { useListings } from "@/components/sales/ListingsProvider";
import { SalesBackLink } from "@/components/sales/SalesPrimitives";
import { catalogApi } from "@/lib/catalogApi";
import { useCatalogQuery } from "@/hooks/useCatalogQuery";
import { CatalogRequestState } from "@/components/sales/CatalogRequestState";

export default function ListingDetailPage({ params }: { params: { id: string } }) {
  const { revision } = useListings();
  const result = useCatalogQuery("listing-" + params.id + "-" + revision, signal => catalogApi.listing(params.id, signal));
  if (!result.data) return <div className="INT400"><SalesBackLink /><CatalogRequestState loading={result.loading} error={result.error} retry={result.reload} skeleton="listing-detail" loadingLabel="Loading listing…" /></div>;
  return <ListingDetail key={result.data.id} listing={result.data} />;
}
