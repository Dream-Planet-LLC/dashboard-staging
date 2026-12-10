"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useFulfillmentOrder, FulfillmentOrderView } from "@/hooks/useFulfillmentOrder";
import { useCatalogQuery } from "@/hooks/useCatalogQuery";
import { fulfillmentApi } from "@/lib/fulfillmentApi";
import { addressText, orderDate, orderMoney, orderNumber } from "@/lib/ordersApi";
import { OrderDetail, ShipmentActionResult, ShipmentGroup } from "@/types/fulfillment";
import { salesButton, salesInput, salesOutlineButton } from "./SalesPrimitives";
import { CatalogRequestState } from "./CatalogRequestState";
import { OrderStatusBadge, orderStatusLabel } from "./OrderStatusBadge";
import { OrdersPagination } from "./OrdersPagination";
import { SalesTimeline } from "./SalesTimeline";
import { ShipmentBooking } from "./ShipmentBooking";
import { cn } from "@/lib/utils";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { DesignIcon } from "./DesignIcon";

function OrderActivityTab({ orderId }: { orderId: string }) {
  const [page, setPage] = useState(1);
  const result = useCatalogQuery(`order-activity-${orderId}-${page}`, signal => fulfillmentApi.activity(orderId, page, signal));
  return <div className="space-y-4"><CatalogRequestState loading={result.loading} error={result.error} retry={result.reload} loadingLabel="Loading order activity…" />
    {!result.loading && !result.error && <>{result.data?.docs.map(event => <article key={event.id} className="border-b border-[#E4E4E4] pb-4"><p className="font-medium capitalize">{event.event_type.replace(/_/g, " ")}</p><p className="text-xs text-[#808080]">{event.admin_name_snapshot || event.actor_type} · {orderDate(event.createdAt)}</p>{event.reason && <p className="mt-2">{event.reason}</p>}{event.before_values && <p className="mt-2 break-all text-xs text-[#808080]">Before: {JSON.stringify(event.before_values)}</p>}{event.after_values && <p className="mt-1 break-all text-xs text-[#808080]">After: {JSON.stringify(event.after_values)}</p>}</article>)}{!result.data?.docs.length && <p className="text-[#808080]">No order activity recorded.</p>}
      {result.data && <OrdersPagination page={result.data.page} pageSize={result.data.limit} total={result.data.totalDocs} hasPrevious={result.data.hasPrevPage} hasNext={result.data.hasNextPage} onChange={setPage} />}</>}
  </div>;
}

export function ShipmentControls({ order, group, view, summary = false }: { order: OrderDetail; group: ShipmentGroup; view: FulfillmentOrderView; summary?: boolean }) {
  const [reason, setReason] = useState("");
  const [outcome, setOutcome] = useState<ShipmentActionResult>();
  const [cancelOpen, setCancelOpen] = useState(false);
  const actions = group.allowed_actions || [];
  useEffect(() => { if (outcome?.status === "cancellation_pending" && group.status === "cancelled") setOutcome(undefined); }, [outcome, group.status]);
  const dreamplanet = group.fulfillment_source === "dreamplanet" && order.fulfillment_source === "dreamplanet";
  const manual = group.handover_type === "manual_dropoff" || group.provider_key === "manual";
  const hasMenuActions = actions.some(action => ["mark_ready", "mark_processing", "prepare", "manual_dropoff", "cancel"].includes(action)) || !!(!manual && group.external_shipment_id) || manual && group.status === "in_transit";
  const delivered = async () => { const result = await view.perform(() => fulfillmentApi.delivered(group.id)); if (result) setOutcome(result); };
  const cancel = async () => { if (!reason.trim()) return; const result = await view.perform(() => fulfillmentApi.cancel(group.id, reason)); if (result) { setOutcome(result); if (result.status === "cancelled") setCancelOpen(false); } };
  if (!dreamplanet) return <p className="text-xs text-[#808080]">This source is read-only in admin fulfillment.</p>;
  return <div className="space-y-3">
    {summary ? <DropdownMenu.Root>
      <DropdownMenu.Trigger aria-label={`Update shipment ${group.id} status`} disabled={view.blocked || !hasMenuActions} className="flex h-10 w-full items-center overflow-hidden rounded-xl bg-[#F75803] text-white shadow-[0_1px_2px_#122B6914] outline-none focus-visible:ring-2 focus-visible:ring-[#F75803] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"><span className="flex flex-1 justify-center px-3 font-medium leading-5">{orderStatusLabel(group.order_status || group.status || order.status)}</span><span className="flex h-full w-[52px] shrink-0 items-center justify-center border-l border-[#F1F1F1]"><DesignIcon name="caret-right-solid" size={20} /></span></DropdownMenu.Trigger>
      <DropdownMenu.Portal><DropdownMenu.Content side="top" align="start" sideOffset={8} className="INT400 z-[60] max-h-[65dvh] w-[var(--radix-dropdown-menu-trigger-width)] overflow-auto rounded-xl border border-[#E2E4E9] bg-white p-2 text-[14px] leading-5 text-[#0A0D14] shadow-[0_12px_24px_#868C981F]">
        {actions.includes("mark_ready") && <DropdownMenu.Item onSelect={() => void view.perform(() => fulfillmentApi.status(group.id, "ready_for_pickup"))} className="cursor-pointer rounded-lg px-2 py-2 outline-none data-[highlighted]:bg-[#F6F8FA]">Ready to deliver</DropdownMenu.Item>}
        {actions.includes("mark_processing") && <DropdownMenu.Item onSelect={() => void view.perform(() => fulfillmentApi.status(group.id, "processing"))} className="cursor-pointer rounded-lg px-2 py-2 outline-none data-[highlighted]:bg-[#F6F8FA]">Mark processing</DropdownMenu.Item>}
        {(actions.includes("prepare") || actions.includes("manual_dropoff")) && <DropdownMenu.Item asChild><Link href={`/shipping?order_id=${order.id}&shipment_group_id=${group.id}`} className="block rounded-lg px-2 py-2 outline-none data-[highlighted]:bg-[#F6F8FA]">Arrange shipping</Link></DropdownMenu.Item>}
        {!manual && group.external_shipment_id && <DropdownMenu.Item onSelect={() => void view.perform(() => fulfillmentApi.refresh(group.id))} className="cursor-pointer rounded-lg px-2 py-2 outline-none data-[highlighted]:bg-[#F6F8FA]">Refresh tracking</DropdownMenu.Item>}
        {manual && group.status === "in_transit" && <DropdownMenu.Item onSelect={() => void delivered()} className="cursor-pointer rounded-lg px-2 py-2 outline-none data-[highlighted]:bg-[#F6F8FA]">Confirm manual delivery received</DropdownMenu.Item>}
        {actions.includes("cancel") && <DropdownMenu.Item onSelect={() => setCancelOpen(true)} className="cursor-pointer rounded-lg px-2 py-2 text-[#C83532] outline-none data-[highlighted]:bg-[#FFF1F0]">Cancel shipment</DropdownMenu.Item>}
      </DropdownMenu.Content></DropdownMenu.Portal>
    </DropdownMenu.Root> : <div className="flex flex-wrap gap-2">
      {actions.includes("mark_ready") && <button type="button" disabled={view.blocked} onClick={() => void view.perform(() => fulfillmentApi.status(group.id, "ready_for_pickup"))} className={salesButton}>Ready to deliver</button>}
      {actions.includes("mark_processing") && <button type="button" disabled={view.blocked} onClick={() => void view.perform(() => fulfillmentApi.status(group.id, "processing"))} className={salesOutlineButton}>Mark processing</button>}
      {(actions.includes("prepare") || actions.includes("manual_dropoff")) && <Link href={`/shipping?order_id=${order.id}&shipment_group_id=${group.id}`} className={cn(salesOutlineButton, view.blocked && "pointer-events-none opacity-50")}>Arrange shipping</Link>}
      {!manual && group.external_shipment_id && <button type="button" disabled={view.blocked} onClick={() => void view.perform(() => fulfillmentApi.refresh(group.id))} className={salesOutlineButton}>Refresh tracking</button>}
      {manual && group.status === "in_transit" && <button type="button" disabled={view.blocked} onClick={() => void delivered()} className={salesButton}>Confirm manual delivery received</button>}
      {actions.includes("cancel") && <button type="button" disabled={view.blocked} onClick={() => setCancelOpen(!cancelOpen)} className={cn(salesOutlineButton, "text-[#C83532]")}>Cancel shipment</button>}
    </div>}
    {cancelOpen && actions.includes("cancel") && <div className="space-y-2 rounded-lg border border-[#E4E4E4] p-3"><label className="block"><span className="mb-1 block">Cancellation reason*</span><textarea aria-label={`Cancellation reason for shipment ${group.id}`} value={reason} onChange={event => setReason(event.target.value)} disabled={view.blocked} className={cn(salesInput, "h-20 resize-y")} /></label><p className="text-xs text-[#808080]">The buyer receives this reason. A confirmed paid refund is credited to their wallet.</p><button type="button" disabled={view.blocked || !reason.trim()} onClick={() => void cancel()} className={cn(salesButton, "bg-[#C83532]")}>Confirm cancellation</button></div>}
    {outcome && <p role="status" className="rounded-lg bg-[#FFEEE6] p-3 text-[#7E2D02]">{outcome.status === "cancellation_pending" ? "Courier cancellation is pending. No completed refund is confirmed yet. This view checks for updates; cancellation can be retried when allowed." : outcome.status === "cancelled" ? `Shipment cancelled. Buyer wallet credit: ${orderMoney(orderNumber(outcome.wallet_refund_amount), outcome.currency)}.` : `Shipment status: ${outcome.status.replace(/_/g, " ")}.`}</p>}
  </div>;
}

export function OrderDetailContent({ orderId, onUpdated }: { orderId: string; onUpdated?: () => void }) {
  const view = useFulfillmentOrder(orderId, onUpdated);
  return <FulfillmentOrderContent view={view} />;
}

function OrderItemsSummary({ order, currency }: { order: OrderDetail; currency: string }) {
  return <section className="space-y-4"><h3 className="font-medium text-[#808080]">Item Summary</h3>{order.items.map(item => <article key={item.id} className="space-y-2 border-b border-[#F1F1F1] pb-4">
    <div className="flex items-start gap-3">
      {(item.image || item.cover_image) && <img src={item.image || item.cover_image || undefined} alt={item.item_title} className="h-12 w-12 shrink-0 rounded-sm object-cover" />}
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-medium">{item.item_title}</p>
        <p className="text-xs text-[#808080]">{[item.color, item.size, `Qty ${item.quantity}`].filter(Boolean).join(" · ")}</p>
        <dl className="flex flex-wrap gap-x-5 gap-y-1"><div><dt className="text-xs text-[#808080]">Unit price</dt><dd>{orderMoney(orderNumber(item.unit_price), currency)}</dd></div><div><dt className="text-xs text-[#808080]">Line total</dt><dd>{orderMoney(orderNumber(item.line_total ?? (orderNumber(item.unit_price) === null ? null : Number(item.unit_price) * item.quantity)), currency)}</dd></div></dl>
        {item.creator_id != null ? <p><Link className="text-xs text-[#F75803]" href={`/sellersstore/${item.creator_id}`}>Seller store #{item.creator_id}</Link></p> : order.fulfillment_source !== "dreamplanet" && <p className="text-xs text-[#808080]">Seller unavailable</p>}
        {item.store_item_id != null && <p className="text-xs text-[#808080]">Store product #{item.store_item_id} · Purchased line #{item.id}</p>}
        {item.variant_id && <p className="break-all text-xs text-[#808080]">Variant: {item.variant_id}</p>}
        {item.status && <OrderStatusBadge status={item.status} variant="third-party" />}
        {item.fulfillment_snapshot?.catalog_listing_id && <Link className="text-xs text-[#F75803]" href={`/listings/${item.fulfillment_snapshot.catalog_listing_id}`}>View source listing</Link>}
      </div>
    </div>
    {[item.fulfillment_snapshot?.print_artwork_image, item.fulfillment_snapshot?.product_mockup_image].filter((url): url is string => !!url && /^https?:\/\//i.test(url)).map((url, index) => <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-xs text-[#F75803]"><img src={url} alt={index === 0 ? "Purchased artwork" : "Product mockup"} className="h-16 w-16 rounded object-contain" />Open artwork / mockup</a>)}
  </article>)}</section>;
}

function OrderDeliverySummary({ order }: { order: OrderDetail }) {
  const address = order.shipping_info;
  const name = address?.contact_name || [address?.first_name, address?.last_name].filter(Boolean).join(" ");
  return <section className="space-y-2"><h3 className="font-medium text-[#808080]">Customer and delivery</h3>{order.user_id != null && <p>Customer #{order.user_id}</p>}{name && <p>{name}</p>}<p>{addressText(address) || "Delivery address not available."}</p>{address?.phone_number && <p>{address.phone_number}</p>}{address?.email && <p className="break-all">{address.email}</p>}</section>;
}

function OrderProviderTracking({ order }: { order: OrderDetail }) {
  const trackingNumber = order.tracking?.tracking_number || order.tracking_number;
  const trackingUrl = order.tracking?.tracking_url || order.tracking_url;
  const sourceLabel = { creator: "Creator", printful: "Printful", digital: "Digital delivery", dreamplanet: "DreamPlanet" }[order.fulfillment_source];
  return <section className="space-y-2"><h3 className="font-medium text-[#808080]">Fulfillment and tracking</h3><p>Fulfilled by {sourceLabel}</p>
    {order.fulfillment_provider && <p>Provider: {order.fulfillment_provider}</p>}
    {order.fulfillment_status && <p>Provider status: {order.fulfillment_status.replace(/_/g, " ")}</p>}
    {order.fulfillment_order_id != null && <p className="break-all">Provider order: {order.fulfillment_order_id}</p>}
    {trackingNumber && <p className="break-all">Tracking number: {trackingNumber}</p>}
    {trackingUrl && /^https?:\/\//i.test(trackingUrl) && <a href={trackingUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-[#F75803] underline">Track order</a>}
  </section>;
}

export function FulfillmentOrderContent({ view, shippingGroupId }: { view: FulfillmentOrderView; shippingGroupId?: number }) {
  const [tab, setTab] = useState("Details");
  const order = view.data;
  const external = order?.fulfillment_source !== "dreamplanet";
  const currency = order?.shipment_groups[0]?.currency || "USD";
  const shippingGroup = order?.shipment_groups.find(group => group.id === shippingGroupId);
  return <div className="INT400 min-w-0 space-y-5 text-[14px] leading-6 text-[#111810]">
    <CatalogRequestState loading={view.loading} error={view.error} retry={view.reload} loadingLabel="Loading order details…" />
    {view.actionError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-[#C83532]">{view.actionError}</p>}
    {order && <>
      <header className="space-y-2"><div className="flex flex-wrap items-center gap-3"><h2 className="text-xl font-medium">Order #{order.id}</h2><OrderStatusBadge status={order.status} /><button type="button" onClick={view.reload} disabled={view.busy} className={salesOutlineButton}>Reload order</button></div><p className="text-[#808080]">Placed {orderDate(order.createdAt)} · Payment {order.payment_status || "not available"}</p></header>
      {order.requires_shipping_fee_approval && <div role="status" className="rounded-lg bg-[#FFEEE6] p-4 text-[#7E2D02]"><p>Waiting for buyer approval of the shipping-fee increase.</p>{order.order_approvals.map(approval => <p key={approval.id} className="text-xs">Approval #{approval.id}: {approval.status || "pending"}{approval.additional_amount != null && ` · ${orderMoney(orderNumber(approval.additional_amount), currency)}`}{approval.expires_at && ` · Expires ${approval.expires_at}`}</p>)}</div>}
      {shippingGroupId != null ? shippingGroup ? <><ShipmentControls order={order} group={shippingGroup} view={view} />{order.fulfillment_source === "dreamplanet" && shippingGroup.fulfillment_source === "dreamplanet" ? <ShipmentBooking key={shippingGroup.id} order={order} shipment={shippingGroup} view={view} /> : <p>This order source is read-only.</p>}</> : <p role="alert">This shipment does not belong to the selected order.</p> : <>
        <div role="tablist" aria-label="Order details view" className="flex gap-3 border-b border-[#E4E4E4]">{(external ? ["Details", "Timeline"] : ["Details", "Timeline", "Activity"]).map(value => <button type="button" role="tab" key={value} aria-selected={tab === value} onClick={() => setTab(value)} className={cn("border-b px-1 pb-3", tab === value ? "border-[#F75803] text-[#111810]" : "border-transparent text-[#808080]")}>{value}</button>)}</div>
        {tab === "Details" && <>
          <OrderItemsSummary order={order} currency={currency} />
          <section><h3 className="mb-3 font-medium text-[#808080]">Payment summary</h3><dl className="space-y-2">{[{ name: "Subtotal", value: order.payment_summary?.subtotal }, { name: "Checkout shipping", value: order.payment_summary?.checkout_shipping_fee }, { name: "Current shipping", value: order.payment_summary?.current_shipping_fee }, { name: "Service fee", value: order.payment_summary?.service_fee }, { name: "Cashback", value: order.payment_summary?.cashback }, { name: "Total paid", value: order.payment_summary?.total_paid }].map(line => <div key={line.name} className="flex justify-between gap-3"><dt className="text-[#808080]">{line.name}</dt><dd>{orderMoney(orderNumber(line.value), currency)}</dd></div>)}</dl><p className="mt-2 text-xs text-[#808080]">{order.payment_method || "Payment method not available"}</p></section>
          <OrderDeliverySummary order={order} />
          {external && <OrderProviderTracking order={order} />}
          {order.shipment_groups.length > 0 && <section className="space-y-4"><h3 className="font-medium text-[#808080]">Shipments</h3>{order.shipment_groups.map(group => <article key={group.id} className="space-y-3 rounded-lg border border-[#E4E4E4] p-4"><p className="font-medium">Shipment #{group.id} · {(group.status || "").replace(/_/g, " ")}</p>{group.ready_at && <p className="text-xs text-[#808080]">Ready {orderDate(group.ready_at)}</p>}<p>Pickup: {addressText(group.pickup_address_snapshot) || "Not available"}</p><p>Ship to: {addressText(group.delivery_address_snapshot) || "Not available"}</p>{group.delivery_address_snapshot?.phone_number && <p>{group.delivery_address_snapshot.phone_number}</p>}{group.courier?.name && <p>Courier: {group.courier.name}</p>}{group.external_tracking_number && <p>Tracking: {group.external_tracking_number}</p>}{[{ url: group.external_tracking_url, label: "Track shipment" }, { url: group.external_label_url, label: "Shipping label" }].filter(link => link.url && /^https?:\/\//i.test(link.url)).map(link => <a key={link.label} href={link.url!} target="_blank" rel="noopener noreferrer" className="mr-3 text-[#F75803] underline">{link.label}</a>)}<ShipmentControls order={order} group={group} view={view} /></article>)}</section>}
          <section><h3 className="mb-3 font-medium text-[#808080]">Refunds</h3>{order.refunds.map(refund => <article key={refund.id} className="mb-3 rounded-lg border p-3"><p>{orderMoney(orderNumber(refund.amount), refund.currency)} · {refund.method || "No payment refund"} · {refund.status}</p>{refund.reason && <p className="text-[#808080]">{refund.reason}</p>}</article>)}{!order.refunds.length && <p className="text-[#808080]">No refunds recorded.</p>}{order.status === "cancelled" && (orderNumber(order.payment_summary.total_paid) || 0) > 0 && order.fulfillment_source === "dreamplanet" && <p className="mt-3 text-xs text-[#808080]">Paid source stock is not restocked automatically. Review reusable units in the source listing inventory.</p>}</section>
        </>}
        {tab === "Timeline" && <section className="space-y-4"><p className="text-[#808080]">Current milestone: {(order.current_milestone || order.tracking?.current_milestone || "Not available").replace(/_/g, " ")}</p>{order.tracking?.production_estimate && <p>Preparation: {order.tracking.production_estimate.min_days}–{order.tracking.production_estimate.max_days} calendar days</p>}{order.tracking?.delivery_estimate && <p>Delivery estimate: {order.tracking.delivery_estimate.min_days}–{order.tracking.delivery_estimate.max_days} days</p>}<SalesTimeline items={(order.tracking?.milestones || []).map(event => ({ title: `${event.milestone.replace(/_/g, " ")} · ${event.source}${event.is_inferred ? " (inferred)" : ""}`, date: event.occurred_at }))} />{!order.tracking?.milestones?.length && <p className="text-[#808080]">No milestones recorded.</p>}</section>}
        {tab === "Activity" && !external && <OrderActivityTab key={order.id} orderId={String(order.id)} />}
      </>}
    </>}
  </div>;
}
