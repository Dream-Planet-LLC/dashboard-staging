"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useFulfillmentOrder } from "@/hooks/useFulfillmentOrder";
import { useCatalogQuery, useCatalogSearch } from "@/hooks/useCatalogQuery";
import { fulfillmentApi } from "@/lib/fulfillmentApi";
import { addressText, orderMoney, orderNumber } from "@/lib/ordersApi";
import { OrderStatus, orderStatuses } from "@/types/orders";
import { PageTitle, PageSubtitle } from "@/components/PageHeading";
import { FulfillmentOrderContent } from "./OrderDetailContent";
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
  const currency = shipment?.currency || "USD";
  const items = shipment?.items_snapshot || [];
  return <div className="INT400 space-y-6 pb-10 text-[14px] leading-6 text-[#111810]">
    <header><Link href="/shipping" className={salesOutlineButton}>Back to shipments</Link><PageTitle className="mt-3">Shipping</PageTitle></header>
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <FulfillmentOrderContent view={view} shippingGroupId={shipmentId} />
      {order && shipment && <aside aria-label="Order summary" className="min-w-0 space-y-5 rounded-lg border border-[#E4E4E4] p-6"><h2 className="text-xl font-medium">Order summary</h2>{items.map((item, index) => <div key={index} className="flex items-start gap-3 border-b border-[#E4E4E4] pb-4">{item.cover_image && <img src={item.cover_image} alt={item.title} className="h-12 w-12 shrink-0 rounded-sm object-cover" />}<div className="min-w-0 flex-1"><p className="font-medium">{item.title}</p><p className="text-xs text-[#808080]">{[item.color, item.size, `Qty ${item.quantity}`].filter(Boolean).join(" · ")}</p></div><span>{orderMoney(orderNumber(item.unit_price) === null ? null : Number(item.unit_price) * item.quantity, currency)}</span></div>)}<div><p className="text-xs text-[#808080]">Ship to</p><p>{addressText(shipment.delivery_address_snapshot)}</p></div>{shipment.courier?.name && <p>Courier: {shipment.courier.name}</p>}{shipment.external_shipment_id && <p className="break-words">Booking reference: {shipment.external_shipment_id}</p>}{shipment.external_tracking_number && <p className="break-words">Tracking ID: {shipment.external_tracking_number}</p>}{shipment.external_tracking_url && /^https?:\/\//i.test(shipment.external_tracking_url) && <a href={shipment.external_tracking_url} target="_blank" rel="noopener noreferrer" className="block text-[#F75803] underline">Track shipment</a>}<dl className="space-y-2 border-t pt-4">{[{ label: "Accepted shipment fee", value: shipment.checkout_shipping_fee }, { label: "Current shipment fee", value: shipment.shipping_fee }, { label: "Order subtotal", value: order.payment_summary.subtotal }, { label: "Order total paid", value: order.payment_summary.total_paid }].map(line => <div key={line.label} className="flex justify-between gap-3"><dt className="text-[#808080]">{line.label}</dt><dd>{orderMoney(orderNumber(line.value), currency)}</dd></div>)}</dl></aside>}
    </div>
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
