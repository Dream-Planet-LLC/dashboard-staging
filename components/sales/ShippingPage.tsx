"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useFulfillmentOrder } from "@/hooks/useFulfillmentOrder";
import { useCatalogQuery, useCatalogSearch } from "@/hooks/useCatalogQuery";
import { fulfillmentApi } from "@/lib/fulfillmentApi";
import { addressText } from "@/lib/ordersApi";
import { OrderStatus, orderStatuses } from "@/types/orders";
import { PageTitle, PageSubtitle } from "@/components/PageHeading";
import { ShipmentBooking } from "./ShipmentBooking";
import { OrderStatusBadge, orderStatusLabels } from "./OrderStatusBadge";
import { SalesSelect } from "./SalesSelect";
import { CatalogRequestState } from "./CatalogRequestState";
import { OrdersPagination } from "./OrdersPagination";
import { salesInput, salesOutlineButton } from "./SalesPrimitives";

function ShipmentQueue({ initialOrderId = "" }: { initialOrderId?: string }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<"all" | OrderStatus>("all");
  const [orderId, setOrderId] = useState(initialOrderId);
  const search = useCatalogSearch(orderId);
  const result = useCatalogQuery(`shipment-queue-${page}-${status}-${search}`, signal => fulfillmentApi.queue({ page, status, ...(search ? { orderId: search } : {}) }, signal));
  return <div className="INT400 space-y-6 pb-10 text-[14px] leading-6 text-[#111810]">
    <header><PageTitle>Shipping</PageTitle><PageSubtitle>Manage order shipments and delivery.</PageSubtitle></header>
    <div className="flex flex-wrap gap-3">
      <label><span className="mb-1 block text-xs text-[#808080]">Order ID</span><input aria-label="Filter shipments by order ID" inputMode="numeric" value={orderId} onChange={event => { setOrderId(event.target.value); setPage(1); }} placeholder="All orders" className={salesInput} /></label>
      <div className="w-full sm:w-[200px]"><label htmlFor="shipment-status-filter" className="mb-1 block text-xs text-[#808080]">Status</label><SalesSelect id="shipment-status-filter" label="Shipment status filter" value={status} onChange={value => { setStatus(value as "all" | OrderStatus); setPage(1); }} compact tone="brand" iconNamespace="orders" className={`${salesInput} data-[state=open]:border-[#F75803]`} menuClassName="rounded-xl p-1.5 shadow-lg" options={[{ value: "all", label: "All statuses" }, ...orderStatuses.map(value => ({ value, label: orderStatusLabels[value] }))]} /></div>
    </div>
    <CatalogRequestState loading={result.loading} error={result.error} retry={result.reload} loadingLabel="Loading shipments…" />
    {!result.loading && !result.error && <div className="space-y-4">{result.data?.docs.map(shipment => <article key={shipment.id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#E4E4E4] p-4"><div className="min-w-0 space-y-1"><p className="font-medium">Order #{shipment.order_id} · Shipment #{shipment.id}</p><OrderStatusBadge status={shipment.order_status || shipment.status || ""} /><p className="text-xs text-[#808080]">{shipment.items_snapshot?.map(item => item.title).join(", ")}</p><p className="text-xs text-[#808080]">{addressText(shipment.delivery_address_snapshot)}</p></div><div className="flex flex-wrap gap-2"><Link href={`/orders/${shipment.order_id}`} className={salesOutlineButton}>View order</Link><Link href={`/shipping?order_id=${shipment.order_id}&shipment_group_id=${shipment.id}`} className={salesOutlineButton}>Open shipment</Link></div></article>)}{!result.data?.docs.length && <p className="py-10 text-center text-[#808080]">No shipments match your filters.</p>}</div>}
    {result.data && !result.loading && !result.error && <OrdersPagination page={result.data.page} pageSize={result.data.limit} total={result.data.totalDocs} hasPrevious={result.data.hasPrevPage} hasNext={result.data.hasNextPage} onChange={setPage} />}
  </div>;
}

function ShippingOrder({ orderId, shipmentId }: { orderId: string; shipmentId: number }) {
  const view = useFulfillmentOrder(orderId);
  const order = view.data;
  const shipment = order?.shipment_groups.find(group => group.id === shipmentId);
  return <div className="INT400 space-y-6 pb-10 text-[14px] leading-6 text-[#111810]">
    <CatalogRequestState loading={!order && view.loading} error={view.error} retry={view.reload} loadingLabel="Loading shipping…" />
    {order && (shipment ? order.fulfillment_source === "dreamplanet" && shipment.fulfillment_source === "dreamplanet"
      ? <ShipmentBooking key={shipment.id} order={order} shipment={shipment} view={view} />
      : <><Link href="/shipping" className={salesOutlineButton}>Back to shipments</Link><p>This order source is read-only.</p></>
      : <p role="alert">This shipment does not belong to the selected order.</p>)}
  </div>;
}

function ShippingView() {
  const params = useSearchParams();
  const orderId = params.get("order_id") || "";
  const shipmentId = params.get("shipment_group_id") || "";
  if (!shipmentId) return <ShipmentQueue initialOrderId={orderId} />;
  if (!/^[1-9]\d*$/.test(orderId) || !/^[1-9]\d*$/.test(shipmentId)) return <p role="alert">Select a valid order and shipment from the Shipping queue.</p>;
  return <ShippingOrder key={`${orderId}-${shipmentId}`} orderId={orderId} shipmentId={Number(shipmentId)} />;
}

export default function ShippingPage() { return <Suspense fallback={<p>Loading shipping…</p>}><ShippingView /></Suspense>; }
