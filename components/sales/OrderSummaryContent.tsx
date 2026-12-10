"use client";

import Link from "next/link";
import { useState } from "react";
import { useFulfillmentOrder } from "@/hooks/useFulfillmentOrder";
import { addressText, orderMoney, orderNumber } from "@/lib/ordersApi";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CatalogRequestState } from "./CatalogRequestState";
import { DesignIcon } from "./DesignIcon";
import { OrderStatusBadge } from "./OrderStatusBadge";
import { ShipmentControls } from "./OrderDetailContent";
import { SalesTimeline } from "./SalesTimeline";

const tabClass = "h-7 flex-1 rounded-[10px] px-2 py-1 text-[14px] font-medium leading-5 tracking-[-0.015em] text-[#868C98] data-[state=active]:bg-white data-[state=active]:text-[#0A0D14] data-[state=active]:shadow-[0_2px_4px_#122B690A,0_4px_8px_#122B6914]";
const sectionClass = "border-t border-[#F1F1F1] p-6";
const headingClass = "font-medium leading-5 tracking-[-0.015em] text-[#808080]";

export function OrderSummaryContent({ orderId, onUpdated, sellers = [] }: { orderId: string; onUpdated?: () => void; sellers?: string[] }) {
  const view = useFulfillmentOrder(orderId, onUpdated);
  const [tab, setTab] = useState("Details");
  const order = view.data;
  const currency = order?.shipment_groups[0]?.currency || "USD";
  const address = order?.shipping_info || order?.shipment_groups[0]?.delivery_address_snapshot;
  const recipient = address?.contact_name || [address?.first_name, address?.last_name].filter(Boolean).join(" ");
  const sellerIds = Array.from(new Set(order?.items.map(item => item.creator_id).filter((id): id is number => id != null) || []));
  const money = (value: number | string | null | undefined) => orderMoney(orderNumber(value), currency);
  const placed = order?.createdAt && !Number.isNaN(new Date(order.createdAt).getTime()) ? new Date(order.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" }) : "—";
  const external = order?.fulfillment_source !== "dreamplanet";
  const trackingNumber = order?.tracking?.tracking_number || order?.tracking_number;
  const trackingUrl = order?.tracking?.tracking_url || order?.tracking_url;
  return <div className="INT400 flex min-h-0 flex-1 flex-col text-[14px] leading-6 tracking-[-0.018em] text-[#111810]">
    <div className="px-6"><CatalogRequestState loading={!order && view.loading} error={view.error} retry={view.reload} loadingLabel="Loading order summary…" /></div>
    {order && <>
      <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col">
        <div className="shrink-0 px-6 pb-6"><div className="flex flex-wrap items-center gap-2"><p className="text-[18px] font-medium leading-6 tracking-[-0.015em]">#{order.id}</p><OrderStatusBadge status={order.status} variant={external ? "third-party" : "platform"} /></div><p className="mt-1 text-[#808080]">Placed {placed}</p><TabsList aria-label="Order summary view" className="mt-4 flex h-9 w-full gap-1 rounded-xl bg-[#F1F1F1] p-1"><TabsTrigger className={tabClass} value="Details">Details</TabsTrigger><TabsTrigger className={tabClass} value="Timeline">Timeline</TabsTrigger></TabsList></div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-[#F1F1F1]">
          {view.actionError && <p role="alert" className="m-6 rounded-lg bg-[#FFEEE6] p-3 text-[#C83532]">{view.actionError}</p>}
          {order.requires_shipping_fee_approval && <div role="status" className="m-6 rounded-lg bg-[#FFEEE6] p-3 text-[#7E2D02]">Waiting for buyer approval of the shipping-fee increase.{order.order_approvals.map(approval => <p key={approval.id} className="mt-1 text-xs">{approval.status || "Pending"}{approval.additional_amount != null && ` · ${money(approval.additional_amount)}`}{approval.expires_at && ` · Expires ${approval.expires_at}`}</p>)}</div>}
          <TabsContent value="Details" className="m-0">
            <section className="p-6"><h3 className={headingClass}>Item Summary</h3><div className="mt-3 space-y-5">{order.items.map(item => <div key={item.id}>
              <div className="flex min-h-12 items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-3">{item.image || item.cover_image ? <img src={item.image || item.cover_image || undefined} alt={item.item_title} className="h-12 w-12 shrink-0 rounded-sm object-cover" /> : <span aria-hidden="true" className="h-12 w-12 shrink-0 rounded-sm bg-[#D9D9D9]" />}<div className="min-w-0"><p className="font-medium leading-5 tracking-[-0.015em]">{item.item_title}</p><p className="text-[#A4A4A4]">{[item.color, item.size, `Qty ${item.quantity}`].filter(Boolean).join(" · ")}</p></div></div><span className="shrink-0">{money(item.line_total ?? (orderNumber(item.unit_price) === null ? null : Number(item.unit_price) * item.quantity))}</span></div>
              {external && <details className="mt-2 text-xs text-[#808080]"><summary className="w-fit cursor-pointer focus-visible:outline-[#F75803]">Item details</summary><dl className="mt-2 space-y-1"><div className="flex justify-between gap-3"><dt>Unit price</dt><dd>{money(item.unit_price)}</dd></div><div className="flex justify-between gap-3"><dt>Line total</dt><dd>{money(item.line_total ?? (orderNumber(item.unit_price) === null ? null : Number(item.unit_price) * item.quantity))}</dd></div></dl><p className="mt-2">Purchased line #{item.id}{item.store_item_id != null && ` · Store product #${item.store_item_id}`}</p>{item.variant_id && <p className="break-all">Variant: {item.variant_id}</p>}{item.creator_id != null ? <Link className="text-[#F75803]" href={`/sellersstore/${item.creator_id}`}>Seller store #{item.creator_id}</Link> : <p>Seller unavailable</p>}{item.status && <div className="mt-2"><OrderStatusBadge status={item.status} variant="third-party" /></div>}</details>}
            </div>)}{!order.items.length && <p className="text-[#808080]">No item details available.</p>}</div>
              <dl className="mt-6 space-y-2"><div className="flex justify-between gap-3"><dt className="text-[#A4A4A4]">Shipping</dt><dd className="font-medium">{money(order.payment_summary.current_shipping_fee ?? order.payment_summary.checkout_shipping_fee)}</dd></div><div className="flex justify-between gap-3"><dt className="text-[#A4A4A4]">Service fee</dt><dd className="font-medium">{money(order.payment_summary.service_fee)}</dd></div>{orderNumber(order.payment_summary.cashback) !== null && Number(order.payment_summary.cashback) !== 0 && <div className="flex justify-between gap-3"><dt className="text-[#A4A4A4]">Cashback</dt><dd>{money(order.payment_summary.cashback)}</dd></div>}<div className="flex justify-between gap-3 text-base font-medium"><dt>Total items ({order.items.reduce((sum, item) => sum + item.quantity, 0)})</dt><dd>{money(order.payment_summary.total_paid)}</dd></div></dl>
            </section>
            <section className={sectionClass}><h3 className={headingClass}>Shipping Address</h3><p className="mt-3 font-medium leading-5">{recipient || "Recipient not available"}</p><p className="mt-1 break-words text-[#808080]">{addressText(address) || "No shipping address provided."}</p></section>
            <section className={sectionClass}><h3 className={headingClass}>Recipient contact</h3><div className="mt-3 space-y-2"><p className="flex items-start gap-2 break-words"><DesignIcon namespace="orders" name="phone" size={20} /><span className="min-w-0">{address?.phone_number || "No phone provided"}</span></p><p className="flex items-start gap-2"><DesignIcon namespace="orders" name="envelope" size={20} /><span className="min-w-0 break-all">{address?.email || "No email provided"}</span></p></div></section>
            <section className={sectionClass}><h3 className={headingClass}>Listed by</h3><div className="mt-3 space-y-3">{sellers.length ? sellers.map(seller => <div key={seller} className="flex min-h-[42px] items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFEEE6] text-base font-medium text-[#7E2D02]">{seller.slice(0, 2).toUpperCase()}</span><div className="min-w-0"><p className="break-words font-medium leading-5">{seller}</p><p className="text-[#A4A4A4]">Creator</p></div></div>) : sellerIds.length ? sellerIds.map(id => <Link key={id} href={`/sellersstore/${id}`} className="flex min-h-[42px] items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFEEE6] text-base font-medium text-[#7E2D02]">{id}</span><div><p className="font-medium leading-5">Seller store #{id}</p><p className="text-[#A4A4A4]">Creator</p></div></Link>) : <p className="text-[#808080]">Seller not available.</p>}</div></section>
            {external && <section className={sectionClass}><h3 className={headingClass}>Fulfillment and tracking</h3><div className="mt-3 space-y-2"><p>Fulfilled by {order.fulfillment_source === "printful" ? "Printful" : order.fulfillment_source === "digital" ? "Digital delivery" : "Creator"}</p>{order.fulfillment_provider && <p>Provider: {order.fulfillment_provider}</p>}{order.fulfillment_status && <p>Provider status: {order.fulfillment_status.replace(/_/g, " ")}</p>}{order.fulfillment_order_id != null && <p className="break-words">Provider order: {order.fulfillment_order_id}</p>}{trackingNumber && <p className="break-words">Tracking number: {trackingNumber}</p>}{trackingUrl && /^https?:\/\//i.test(trackingUrl) && <a href={trackingUrl} target="_blank" rel="noopener noreferrer" className="block text-[#F75803] underline">Track order</a>}</div></section>}
            <section className={sectionClass}><details><summary className="w-fit cursor-pointer text-[#808080] focus-visible:outline-[#F75803]">More order details</summary><div className="mt-3"><Link href={`/orders/${order.id}`} className="text-[#F75803] underline">View full order details</Link></div></details></section>
          </TabsContent>
          <TabsContent value="Timeline" className="m-0 p-6"><SalesTimeline items={(order.tracking?.milestones || []).map(event => ({ title: event.milestone.replace(/_/g, " ").replace(/^\w/, character => character.toUpperCase()), date: event.occurred_at }))} />{!order.tracking?.milestones?.length && <p className="text-[#808080]">No milestones recorded.</p>}</TabsContent>
        </div>
      </Tabs>
      {!external && order.shipment_groups.length > 0 && <footer className="max-h-[60%] shrink-0 overflow-y-auto border-t border-[#E4E4E4] p-6"><div className="space-y-3">{order.shipment_groups.map(group => <div key={group.id}>{order.shipment_groups.length > 1 && <p className="mb-2 text-xs text-[#808080]">Shipment #{group.id}</p>}<ShipmentControls order={order} group={group} view={view} summary /></div>)}</div></footer>}
    </>}
  </div>;
}
