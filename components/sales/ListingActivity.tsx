"use client";

import { useState } from "react";
import { ActivityDto, actorLabel, catalogApi } from "@/lib/catalogApi";
import { useCatalogQuery } from "@/hooks/useCatalogQuery";
import { CatalogRequestState } from "./CatalogRequestState";
import { money, SalesPagination, salesPanel } from "./SalesPrimitives";

const titles: Record<string, string> = { listing_created: "Listing created", listing_updated: "Listing updated", status_changed: "Status changed", variant_added: "Variant added", variant_updated: "Variant updated", variant_deleted: "Variant deleted", stock_updated: "Stock updated" };
const labels: Record<string, string> = { name: "Name", description: "Description", base_price: "Base price", images: "Images", category_ids: "Categories", status: "Status", color_name: "Color", color_hex: "Color hex", size: "Size", on_hand_units: "On-hand stock", price_override: "Price override", reserved_units: "Reserved stock" };
const object = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
function valueLabel(value: unknown, field: string): string {
  if (value == null) return field === "price_override" ? "Base price" : "Not set";
  if (field === "base_price" || field === "price_override") return money(Number(value));
  if (field === "images" && Array.isArray(value)) return `${value.length} image${value.length === 1 ? "" : "s"}`;
  if (Array.isArray(value)) return value.map(item => typeof item === "object" ? "Updated" : String(item)).join(", ") || "None";
  if (typeof value === "object") return Object.entries(object(value)).map(([key, val]) => `${labels[key] || key.replace(/_/g, " ")}: ${valueLabel(val, key)}`).join("; ");
  return String(value);
}
function details(event: ActivityDto) {
  const changes = event.changes;
  if ("before" in changes && "after" in changes) {
    const field = event.event_type === "stock_updated" ? "on_hand_units" : "status";
    return [{ label: labels[field], text: valueLabel(changes.before, field) + " → " + valueLabel(changes.after, field) }];
  }
  const fields = changes.changes ? object(changes.changes) : event.event_type === "variant_deleted" ? object(changes.before) : changes;
  return Object.entries(fields).filter(([field]) => field in labels).map(([field, value]) => {
    const delta = object(value);
    return { label: labels[field], text: "before" in delta && "after" in delta ? valueLabel(delta.before, field) + " → " + valueLabel(delta.after, field) : valueLabel(value, field) };
  });
}
export function ListingActivity({ listingId }: { listingId: string }) {
  const [page, setPage] = useState(1);
  const result = useCatalogQuery("activity-" + listingId + "-" + page, signal => catalogApi.activity(listingId, page, signal));
  return <section aria-label="Product activity" className={salesPanel}>
    <CatalogRequestState loading={result.loading} error={result.error} retry={result.reload} skeleton={!result.data ? "activity" : undefined} compact={!!result.data} loadingLabel={result.data ? "Refreshing activity…" : "Loading activity…"} />
    {result.data && <ol className="space-y-6">{result.data?.docs.map(event => <li key={event.id} className="border-l-2 border-[#F75803] pl-4"><p className="font-medium">{titles[event.event_type] || "Listing changed"}</p><p className="mt-1 text-[#808080]">{actorLabel(event.actor, event.actor_id)} · {new Date(event.createdAt).toLocaleString()}</p><dl className="mt-2 space-y-1 text-sm">{details(event).map((detail, index) => <div key={index} className="flex flex-wrap gap-2"><dt className="text-[#808080]">{detail.label}:</dt><dd className="break-all">{detail.text}</dd></div>)}</dl></li>)}</ol>}
    {!result.loading && !result.error && !result.data?.docs.length && <p className="py-10 text-center text-[#808080]">No activity recorded yet.</p>}
    {result.data && <div className="mt-5"><SalesPagination page={page} pageSize={20} total={result.data.totalDocs} onChange={setPage} /></div>}
  </section>;
}
