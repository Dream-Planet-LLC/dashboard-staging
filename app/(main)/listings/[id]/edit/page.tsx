"use client";

import ListingForm from "@/components/sales/ListingForm";
import { SalesBackLink } from "@/components/sales/SalesPrimitives";
import { catalogApi } from "@/lib/catalogApi";
import { useCatalogQuery } from "@/hooks/useCatalogQuery";
import { CatalogRequestState } from "@/components/sales/CatalogRequestState";

export default function EditListingPage({ params }: { params: { id: string } }) {
  const result = useCatalogQuery("edit-" + params.id, async signal => {
    const [listing, variants] = await Promise.all([catalogApi.listing(params.id, signal), catalogApi.inventory(params.id, signal)]);
    return { ...listing, variants };
  });
  if (!result.data) return <div className="INT400"><SalesBackLink /><CatalogRequestState loading={result.loading} error={result.error} retry={result.reload} skeleton="listing-form" loadingLabel="Loading listing editor…" /></div>;
  return <ListingForm key={result.data.id} listing={result.data} />;
}
