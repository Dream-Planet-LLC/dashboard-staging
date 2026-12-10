import Link from "next/link";
import { useState } from "react";
import { orderMoney, orderNumber } from "@/lib/ordersApi";
import { fulfillmentApi } from "@/lib/fulfillmentApi";
import { FulfillmentOrderView } from "@/hooks/useFulfillmentOrder";
import { DropoffOptions, HandoverType, OrderDetail, PickupOptions, PreparedShipping, ShipmentActionResult, ShipmentGroup } from "@/types/fulfillment";
import { DesignIcon } from "./DesignIcon";
import { OrderStatusBadge } from "./OrderStatusBadge";
import { ShippingSummary } from "./ShippingSummary";
import { ShippingPickupOptions } from "./ShippingPickupOptions";
import { isSelectableDropoffLocation, pickupOptionLabel } from "@/lib/shippingOptions";
import { salesButton, salesInput, salesOutlineButton } from "./SalesPrimitives";
import { cn } from "@/lib/utils";

type Method = HandoverType | "tracking";
type Manual = { courier_name: string; courier_address: string; courier_phone_number: string; tracking_number: string; shipping_fee: string; tracking_url: string };
const methods = [{ id: "pickup", label: "Schedule pickup", icon: "truck" }, { id: "dropoff", label: "Courier drop-off", icon: "storefront" }, { id: "tracking", label: "Provide tracking", icon: "barcode" }] as const;
const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F75803] focus-visible:ring-offset-2";
const courierImage = (name: string) => [[/fedex/i, "fedex.svg"], [/dhl/i, "dhl.svg"], [/aramex/i, "aramex.svg"], [/\bups\b/i, "ups.png"], [/gig/i, "gig.png"]].find(([pattern]) => (pattern as RegExp).test(name))?.[1] as string | undefined;

export function ShippingBookingLayout({ order, shipment, view, method, prepared, rateId, pickup, dropoff, optionId, loading, error, outcome, manual, canPrepare, canConfirm, completed, onMethod, onPrepare, onRate, onOption, onManual, onConfirm, onHandover }: {
  order: OrderDetail; shipment: ShipmentGroup; view: FulfillmentOrderView; method: Method; prepared?: PreparedShipping; rateId: string; pickup?: PickupOptions; dropoff?: DropoffOptions; optionId: string; loading: boolean; error: string; outcome?: ShipmentActionResult; manual: Manual; canPrepare: boolean; canConfirm: boolean; completed: boolean;
  onMethod: (method: Method) => void; onPrepare: () => Promise<void>; onRate: (id: string) => Promise<void>; onOption: (id: string) => void; onManual: (key: keyof Manual, value: string) => void; onConfirm: () => Promise<void>; onHandover: () => Promise<void>;
}) {
  const [summaryOpen, setSummaryOpen] = useState(true);
  const disabled = view.blocked || loading;
  const pending = order.requires_shipping_fee_approval || outcome?.status === "buyer_approval_required";
  const rate = prepared?.rates.find(item => item.rate_id === rateId);
  const selectedPickup = pickup?.pickup_options.find(option => option.option_id === optionId) || shipment.selected_handover?.pickup_option || (pickup?.selection_required === false && pickup.pickup_options.length === 1 ? pickup.pickup_options[0] : undefined);
  const pickupLabel = pickupOptionLabel(selectedPickup);
  const selectedDropoff = dropoff?.locations.find(option => option.location_id === optionId) || shipment.selected_handover?.dropoff_location;
  const currency = shipment.currency || "USD";
  const courier = method === "tracking" ? manual.courier_name : rate?.courier_name || shipment.courier?.name || undefined;
  const shippingFee = method === "tracking" && manual.shipping_fee.trim() ? orderNumber(manual.shipping_fee) : method === "tracking" && !completed ? null : orderNumber(!completed && rate ? rate.current_shipping_fee : shipment.shipping_fee ?? shipment.checkout_shipping_fee);
  const notice = pending || outcome || shipment.external_shipment_id ? <div role="status" className={cn("flex items-start gap-3 rounded-lg px-3 py-4", pending ? "bg-[#FFEEE6] text-[#7E2D02]" : "bg-[#F1F8F2] text-[#2BAC47]")}>
    <DesignIcon namespace="shipping" name="info-green" color={pending ? "#7E2D02" : "#2BAC47"} />
    <div className="min-w-0 font-medium leading-5">
      {pending ? <>Waiting for buyer approval of the shipping-fee increase.{outcome?.additional_amount != null && <> Additional amount: {orderMoney(orderNumber(outcome.additional_amount), outcome.currency)}.</>}{outcome?.expires_at && <> Approval expires {outcome.expires_at}.</>} This view checks for updates automatically.</>
        : shipment.status === "delivered" ? "Shipment delivered."
        : shipment.status === "cancelled" ? "Shipment cancelled."
        : shipment.status === "cancellation_pending" ? "Shipment cancellation is pending."
        : shipment.status === "in_transit" || outcome?.status === "in_transit" ? method === "tracking" ? "Manual handover saved. Shipment is in transit." : "Shipment is in transit."
        : outcome?.status === "booked" || shipment.external_shipment_id ? <>Your booking is confirmed!{pickupLabel && <> Pickup: {pickupLabel}.</>}{method === "dropoff" && selectedDropoff && <> Drop off your parcel at {selectedDropoff.name}.</>} The shipment remains ready until physical handover.</>
        : `Shipment status: ${(outcome?.status || shipment.status || "").replace(/_/g, " ")}.`}
      {outcome?.amount_refunded != null && <p className="mt-2">Buyer wallet refund: {orderMoney(orderNumber(outcome.amount_refunded), outcome.currency)}</p>}
      {outcome?.buyer_refund_amount != null && <p className="mt-2">Buyer wallet refund: {orderMoney(orderNumber(outcome.buyer_refund_amount), outcome.currency)}</p>}
    </div>
  </div> : null;
  const footer = !completed && (method === "tracking" ? shipment.allowed_actions?.includes("manual_dropoff") : shipment.allowed_actions?.includes("confirm"));
  return <div className="INT400 pb-24 text-[14px] leading-6 tracking-[-0.018em] text-[#111810]">
    <div className={cn("grid items-start gap-6", summaryOpen && "xl:grid-cols-[minmax(0,1fr)_360px]")}>
      <section aria-label={`Shipping options for shipment ${shipment.id}`} className={cn("min-w-0", !summaryOpen && "max-w-[720px]")}>
        <header>
          <Link href="/shipping" className={cn("flex h-6 w-fit items-center gap-2 text-[#808080]", focus)}><DesignIcon namespace="shipping" name="back" size={16} />Back to shipments</Link>
          <h1 className="mt-0.5 text-2xl font-medium leading-8 tracking-[-0.015em]">Shipping</h1>
          <div className="mt-0.5 flex min-h-6 flex-wrap items-center gap-3"><span className="text-[#808080]">Order #{order.id}</span><span className="h-[3px] w-[3px] rounded-full bg-[#E4E4E4]" />{(shipment.order_status || order.status) === "ready_for_pickup" ? <span className="rounded-[32px] bg-[#2BAC47] px-2 py-1 text-xs font-medium leading-4 tracking-[0.06em] text-white">READY TO SHIP</span> : <OrderStatusBadge status={shipment.order_status || order.status} />}</div>
        </header>
        <div role="tablist" aria-label="Shipping method" className="mt-6 flex flex-wrap gap-3">{methods.map(item => <button key={item.id} id={`shipping-tab-${item.id}`} aria-controls={`shipping-${item.id}`} type="button" role="tab" aria-selected={method === item.id} disabled={disabled || completed} onClick={() => onMethod(item.id)} className={cn("flex h-10 w-[162px] items-center justify-center gap-2 rounded-lg border bg-white font-medium leading-5 tracking-[-0.015em] text-[#5B5B5B] disabled:cursor-not-allowed", focus, method === item.id ? "border-transparent bg-[#FFEEE6] text-[#F75803]" : "border-[#E4E4E4]")}><DesignIcon namespace="shipping" name={item.icon} size={20} color={method === item.id ? "#F75803" : undefined} />{item.label}</button>)}</div>
        <div id={`shipping-${method}`} role="tabpanel" aria-labelledby={`shipping-tab-${method}`} className="mt-8 flex flex-col gap-4">
          {view.actionError && <p role="alert" className="rounded-lg bg-[#FFEEE6] p-3 text-[#C83532]">{view.actionError}</p>}
          {error && <p role="alert" className="rounded-lg bg-[#FFEEE6] p-3 text-[#C83532]">{error}</p>}
          {method !== "tracking" ? <>
            {!prepared && canPrepare && (view.busy || view.loading) && <div role="status" aria-label="Loading courier rates" className="space-y-4">{[0, 1, 2].map(index => <div key={index} aria-hidden="true" className="flex h-[74px] items-center gap-3.5 rounded-lg border border-[#E4E4E4] px-4 motion-safe:animate-pulse"><span className="h-5 w-5 rounded-full border-2 border-[#E4E4E4]" /><span className="h-10 w-10 rounded-lg bg-[#F1F1F1]" /><span className="h-4 w-28 rounded bg-[#F1F1F1]" /></div>)}</div>}
            {prepared && <div role="radiogroup" aria-label="Couriers" className="flex flex-col gap-4">{prepared.rates.map(item => {
              const selected = rateId === item.rate_id;
              const image = courierImage(item.courier_name);
              return <div key={item.rate_id} className={cn("overflow-hidden rounded-lg border border-[#E4E4E4] bg-white", selected && "border-[#F75803] shadow-[inset_0_0_0_0.5px_#F75803]")}>
                <button type="button" role="radio" aria-checked={selected} disabled={disabled || completed || pending} aria-label={`${item.courier_name} ${item.service_name}`} onClick={() => void onRate(item.rate_id)} className={cn("flex min-h-[72px] w-full items-center gap-3.5 px-4 py-4 text-left disabled:cursor-not-allowed", focus)}>
                  <DesignIcon namespace="shipping" name={selected ? "radio-checked" : "radio-unchecked"} size={22} />
                  {image ? <img src={`/images/shipping/${image}`} alt="" className="h-10 w-10 shrink-0 rounded-lg object-contain" /> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F7F7F7]"><DesignIcon namespace="shipping" name="truck" /></span>}
                  <span className="min-w-0 flex-1"><span className="block font-medium leading-5 tracking-[-0.015em]">{item.courier_name}</span><span className="block text-xs leading-4 text-[#808080]">{[item.service_name, item.estimated_delivery_min_days != null ? `${item.estimated_delivery_min_days}–${item.estimated_delivery_max_days ?? item.estimated_delivery_min_days} days` : ""].filter(Boolean).join(" · ")}</span></span>
                  <span className="shrink-0 pl-2 text-xs font-medium leading-4 tracking-[0.06em]">{orderMoney(orderNumber(item.current_shipping_fee), item.currency)}</span>
                </button>
                {selected && <div className="space-y-3 border-t border-[#E4E4E4]/50 px-4 pb-4 pt-3.5">
                  {completed ? <><p className="flex items-center gap-2 font-medium leading-5"><DesignIcon namespace="shipping" name="package" />{method === "pickup" ? "Pickup scheduled" : "Drop-off booked"}</p><div className="flex items-center gap-2 rounded-lg bg-[#F1F1F1] px-2 py-2"><DesignIcon namespace="shipping" name={method === "pickup" ? "calendar" : "warehouse"} />{method === "pickup" ? pickupLabel || "Booking confirmed" : selectedDropoff?.name || "Booking confirmed"}</div></>
                    : <>
                      {item.adjustment === "additional_charge" && <p className="rounded-lg bg-[#FFEEE6] p-3 text-[#7E2D02]">Additional {orderMoney(orderNumber(item.difference), item.currency)} requires buyer approval before booking.</p>}
                      {item.adjustment === "refund" && <p className="rounded-lg bg-[#F1F8F2] p-3 text-[#2BAC47]">The fee reduction will be refunded to the buyer wallet when confirmed.</p>}
                      {loading && <p role="status" className="text-[#808080]">Loading courier options…</p>}
                      {method === "pickup" && pickup && <ShippingPickupOptions key={item.rate_id} options={pickup} selected={optionId} disabled={disabled || pending} onChange={onOption} />}
                      {method === "dropoff" && dropoff && <><p className="flex items-center gap-2 font-medium leading-5"><DesignIcon namespace="shipping" name="warehouse" />Courier drop-off location</p>{dropoff.locations.filter(isSelectableDropoffLocation).map(location => <button type="button" key={location.location_id} disabled={disabled || pending} aria-pressed={optionId === location.location_id} onClick={() => onOption(location.location_id)} className={cn("block w-full rounded-lg border p-3 text-left", focus, optionId === location.location_id ? "border-[#F75803] bg-[#FFEEE6]" : "border-[#E4E4E4]")}><span className="block font-medium">{location.name}</span><span className="block text-xs text-[#808080]">{location.address}</span></button>)}{dropoff.locations.some(location => !isSelectableDropoffLocation(location)) && <p role="alert" className="text-[#C83532]">The courier returned incomplete depot details. Reload rates or choose another courier or method.</p>}{!dropoff.locations.length && <p role="status" className="text-[#808080]">This courier returned no drop-off depots for this shipment. Choose another courier or method, or reload rates.</p>}</>}
                    </>}
                </div>}
              </div>;
            })}{!prepared.rates.length && <p role="status" className="text-[#808080]">{method === "dropoff" ? "No courier drop-off services were returned for this shipment. Reload courier rates or choose Schedule pickup." : "No pickup courier rates were returned for this shipment. Reload rates or choose another shipping method."}</p>}</div>}
            {completed && !prepared && <div className="rounded-lg border border-[#F75803] p-4"><p className="flex items-center gap-2 font-medium"><DesignIcon namespace="shipping" name="package" />{shipment.courier?.name || "Shipment"} · {(shipment.status || "booked").replace(/_/g, " ")}</p>{pickupLabel && <p className="mt-2 rounded-lg bg-[#F1F1F1] p-2">{pickupLabel}</p>}{selectedDropoff && <p className="mt-2 rounded-lg bg-[#F1F1F1] p-2">{selectedDropoff.name} · {selectedDropoff.address}</p>}</div>}
            {canPrepare && !view.busy && <button type="button" onClick={() => void onPrepare()} disabled={disabled} className={cn(salesOutlineButton, "w-fit")}>{prepared ? "Reload courier rates" : "Retry courier rates"}</button>}
            {!canPrepare && !prepared && !completed && !pending && <p className="text-[#808080]">Courier booking is available when this shipment is ready and shipping is allowed. <Link href={`/orders/${order.id}`} className="text-[#F75803] underline">View order</Link></p>}
          </> : <>
            <p className="text-xs leading-5 text-[#808080]">Save these details after physical handover to your courier. Accepted shipping fee: {orderMoney(orderNumber(shipment.checkout_shipping_fee), currency)}.</p>
            <form id="shipping-manual-form" className="flex flex-col gap-5" onSubmit={event => { event.preventDefault(); void onHandover(); setSummaryOpen(true); }}>
              {([{ key: "courier_name", label: "Courier name", placeholder: "Name of the courier you used" }, { key: "tracking_number", label: "Tracking ID", placeholder: "Tracking ID from your courier receipt" }, { key: "shipping_fee", label: "Shipping price ($)", placeholder: "0.00" }, { key: "courier_address", label: "Courier address", placeholder: "Address of the courier you used" }, { key: "courier_phone_number", label: "Courier phone number", placeholder: "Courier contact number" }, { key: "tracking_url", label: "Tracking URL (optional)", placeholder: "https://" }] as const).map(field => <div key={field.key}><label htmlFor={`shipping-${field.key}`} className="mb-1 flex items-center gap-1 font-medium leading-5 tracking-[-0.006em] text-[#0A0D14]">{field.label}{field.key !== "tracking_url" && <span aria-hidden="true" className="text-[#375DFB]">*</span>}</label><input id={`shipping-${field.key}`} required={field.key !== "tracking_url"} value={manual[field.key]} placeholder={field.placeholder} onChange={event => onManual(field.key, event.target.value)} disabled={disabled || completed || pending || !shipment.allowed_actions?.includes("manual_dropoff")} inputMode={field.key === "shipping_fee" ? "decimal" : field.key === "courier_phone_number" ? "tel" : "text"} className={cn(salesInput, "font-normal leading-5 tracking-[-0.006em]", completed && "border-transparent bg-[#F6F8FA] text-[#868C98] shadow-none")} /></div>)}
            </form>
          </>}
          {!summaryOpen && <>{notice}<button type="button" onClick={() => setSummaryOpen(true)} className={cn(salesOutlineButton, "w-fit")}><DesignIcon namespace="shipping" name="package" />Show order summary</button></>}
          {completed && shipment.external_shipment_id && shipment.provider_key !== "manual" && <button type="button" disabled={disabled} onClick={() => void view.perform(() => fulfillmentApi.refresh(shipment.id))} className={cn(salesOutlineButton, "w-fit")}>Refresh tracking</button>}
        </div>
      </section>
      {summaryOpen && <ShippingSummary order={order} shipment={shipment} method={method} courier={courier} pickupLabel={pickupLabel} location={method === "tracking" ? manual.courier_address : selectedDropoff?.address} tracking={method === "tracking" ? manual.tracking_number : shipment.external_tracking_number || undefined} shippingFee={shippingFee} notice={notice} onClose={() => setSummaryOpen(false)} />}
    </div>
    {footer && <footer className="fixed inset-x-0 bottom-0 z-20 flex h-20 items-center justify-end border-t border-[#E4E4E4] bg-white px-4 md:left-[226px] md:px-8">{method === "tracking" ? <button type="submit" form="shipping-manual-form" disabled={disabled || pending} className={salesButton}>Save shipping details</button> : <button type="button" onClick={() => { void onConfirm(); setSummaryOpen(true); }} disabled={disabled || !canConfirm} className={salesButton}>{view.busy ? "Confirming…" : method === "pickup" ? "Confirm & ship" : "Create drop off booking"}</button>}</footer>}
  </div>;
}
