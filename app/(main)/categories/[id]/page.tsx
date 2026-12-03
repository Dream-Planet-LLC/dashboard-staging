"use client";

import Link from "next/link";
import { catalogApi } from "@/lib/catalogApi";
import { useCatalogQuery } from "@/hooks/useCatalogQuery";
import { CatalogRequestState } from "@/components/sales/CatalogRequestState";
import { CategoryDetail } from "@/components/sales/CategoryDetail";

export default function CategoryDetailPage({ params }: { params: { id: string } }) {
  const result = useCatalogQuery("category-" + params.id, signal => catalogApi.category(params.id, signal));
  return result.data ? <CategoryDetail key={result.data.id} category={result.data} onRefresh={result.reload} /> : <div className="INT400 py-8"><Link href="/categories" className="inline-block text-[#F75803]">Back to categories</Link><CatalogRequestState loading={result.loading} error={result.error} retry={result.reload} skeleton="category-detail" loadingLabel="Loading category…" /></div>;
}
