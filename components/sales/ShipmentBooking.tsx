"use client";

import { useEffect, useRef, useState } from "react";
import { fulfillmentApi } from "@/lib/fulfillmentApi";
import { addressText, orderMoney, orderNumber } from "@/lib/ordersApi";
import { DropoffOptions, HandoverType, OrderDetail, PickupOptions, PreparedShipping, ShipmentActionResult, ShipmentGroup } from "@/types/fulfillment";
import { FulfillmentOrderView } from "@/hooks/useFulfillmentOrder";
import { DesignIcon } from "./DesignIcon";
import { salesButton, salesInput, salesOutlineButton } from "./SalesPrimitives";
import { cn } from "@/lib/utils";

type Method = HandoverType | "tracking";
const courierImage = (name: string) => [[/fedex/i, "fedex.svg"], [/dhl/i, "dhl.svg"], [/aramex/i, "aramex.svg"], [/\bups\b/i, "ups.png"], [/gig/i, "gig.png"]].find(([pattern]) => (pattern as RegExp).test(name))?.[1] as string | undefined;
export function ShipmentBooking({ order, shipment, view }: { order: OrderDetail; shipment: ShipmentGroup; view: FulfillmentOrderView }) {
  const [method, setMethod] = useState<Method>("pickup");
  const [prepared, setPrepared] = useState<PreparedShipping>();
  const [rateId, setRateId] = useState("");
  const [pickup, setPickup] = useState<PickupOptions>();
  const [dropoff, setDropoff] = useState<DropoffOptions>();
  const [optionId, setOptionId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [outcome, setOutcome] = useState<ShipmentActionResult>();
  const [manual, setManual] = useState({ courier_name: "", courier_address: "", courier_phone_number: "", tracking_number: "", shipping_fee: "", tracking_url: "" });
  const request = useRef(0);
  const reading = useRef(false);
  const actions = shipment.allowed_actions || [];
  useEffect(() => { if (outcome?.status === "buyer_approval_required" && ["booked", "in_transit", "delivered", "cancelled"].includes(shipment.status || "")) setOutcome(undefined); }, [outcome, shipment.status]);
  const disabled = view.blocked || loading;
  const currency = shipment.currency || "USD";
  const rate = prepared?.rates.find(item => item.rate_id === rateId);
  const canPrepare = actions.includes("prepare") && !order.requires_shipping_fee_approval;
  const changeMethod = (value: Method) => { request.current++; setMethod(value); setPrepared(undefined); setRateId(""); setPickup(undefined); setDropoff(undefined); setOptionId(""); setError(""); setOutcome(undefined); };
  const prepare = async () => {
    if (method === "tracking" || disabled || !canPrepare) return;
    setError(""); setOutcome(undefined); setPrepared(undefined); setRateId(""); setPickup(undefined); setDropoff(undefined); setOptionId("");
    const result = await view.perform(() => fulfillmentApi.prepare(shipment.id, method));
    if (result) { if (!Array.isArray(result.rates) || result.type !== method || result.shipment_group_id !== shipment.id) setError("The server returned incomplete courier rates. Load rates again."); else setPrepared(result); }
  };
  const chooseRate = async (value: string) => {
    if (reading.current || disabled || method === "tracking" || !prepared?.rates.some(item => item.rate_id === value)) return;
    reading.current = true; const sequence = ++request.current;
    setRateId(value); setOptionId(""); setPickup(undefined); setDropoff(undefined); setError(""); setLoading(true);
    try {
      if (method === "pickup") { const data = await fulfillmentApi.pickupOptions(shipment.id, value); if (sequence === request.current) setPickup(data); }
      else { const data = await fulfillmentApi.dropoffLocations(shipment.id, value); if (sequence === request.current) setDropoff(data); }
    } catch (error) { if (sequence === request.current) { setError(error instanceof Error ? error.message : "Unable to load courier options. Reload rates."); setPrepared(undefined); setRateId(""); view.reload(); } }
    finally { reading.current = false; if (sequence === request.current) setLoading(false); }
  };
  const canConfirm = method !== "tracking" && !!rate && actions.includes("confirm") && (method === "pickup" ? !!pickup && (!pickup.selection_required || pickup.pickup_options.some(option => option.option_id === optionId)) : !!dropoff?.locations.some(option => option.location_id === optionId));
  const confirm = async () => {
    if (!canConfirm || disabled) return;
    const result = await view.perform(() => fulfillmentApi.confirm(shipment.id, { type: method, rate_id: rateId, ...(method === "pickup" && optionId ? { pickup_option_id: optionId } : {}), ...(method === "dropoff" ? { dropoff_location_id: optionId } : {}) }));
    if (result) setOutcome(result);
    else { setPrepared(undefined); setRateId(""); setOptionId(""); setPickup(undefined); setDropoff(undefined); }
  };
  const handover = async () => {
    if (disabled || !actions.includes("manual_dropoff")) return;
    setError("");
    const fee = Number(manual.shipping_fee), accepted = orderNumber(shipment.checkout_shipping_fee);
    if (!manual.shipping_fee.trim() || accepted === null || !Number.isFinite(fee) || fee < 0 || fee > accepted) { setError("Enter the actual shipping fee, no higher than the accepted checkout fee."); return; }
    if (currency !== "USD") { setError("Manual delivery requires a USD shipment."); return; }
    const result = await view.perform(() => fulfillmentApi.manual(shipment.id, { ...manual, shipping_fee: fee, currency: "USD" }));
    if (result) setOutcome(result);
  };
  return <section aria-label={`Shipping options for shipment ${shipment.id}`} className="space-y-5 pb-24">
    <div className="grid gap-4 rounded-lg border border-[#E4E4E4] p-4 sm:grid-cols-2"><div><p className="text-xs text-[#808080]">Pickup origin</p><p className="mt-1">{shipment.pickup_address_snapshot?.contact_name}</p><p>{addressText(shipment.pickup_address_snapshot) || "Not available"}</p></div><div><p className="text-xs text-[#808080]">Ship to</p><p className="mt-1">{shipment.delivery_address_snapshot?.contact_name}</p><p>{addressText(shipment.delivery_address_snapshot) || "Not available"}</p></div></div>
    {order.requires_shipping_fee_approval && <p role="status" className="rounded-lg bg-[#FFEEE6] p-3 text-[#7E2D02]">Waiting for the buyer to approve the shipping-fee increase. This view checks for updates automatically.</p>}
    <div role="tablist" aria-label="Shipping method" className="flex flex-wrap gap-3">{([{ id: "pickup", label: "Schedule pickup", icon: "truck" }, { id: "dropoff", label: "Courier drop-off", icon: "storefront" }, { id: "tracking", label: "Provide tracking", icon: "barcode" }] as const).map(item => <button key={item.id} type="button" role="tab" aria-selected={method === item.id} disabled={disabled} onClick={() => changeMethod(item.id)} className={cn("flex h-10 items-center gap-2 rounded-lg border px-4", method === item.id ? "border-transparent bg-[#FFEEE6] text-[#F75803]" : "border-[#E4E4E4] text-[#5B5B5B]")}><DesignIcon namespace="shipping" name={item.icon} size={20} color={method === item.id ? "#F75803" : undefined} />{item.label}</button>)}</div>
    {method !== "tracking" ? <>
      <button type="button" onClick={() => void prepare()} disabled={disabled || !canPrepare} className={salesOutlineButton}>{view.busy ? "Loading…" : prepared ? "Reload courier rates" : "Load courier rates"}</button>
      {!canPrepare && !prepared && <p className="text-[#808080]">Courier booking is available when this shipment is ready and shipping is allowed.</p>}
      {prepared && <div role="radiogroup" aria-label="Courier rates" className="space-y-4">{prepared.rates.map(item => <div key={item.rate_id} className={cn("overflow-hidden rounded-lg border", rateId === item.rate_id ? "border-[#F75803]" : "border-[#E4E4E4]")}>
        <button type="button" role="radio" aria-checked={rateId === item.rate_id} disabled={disabled} aria-label={`${item.courier_name} ${item.service_name}`} onClick={() => void chooseRate(item.rate_id)} className="flex w-full items-start gap-3 p-4 text-left"><DesignIcon namespace="shipping" name={rateId === item.rate_id ? "radio-checked" : "radio-unchecked"} size={22} />{courierImage(item.courier_name) ? <img src={`/images/shipping/${courierImage(item.courier_name)}`} alt="" className="h-10 w-10 shrink-0 rounded-lg object-contain" /> : <DesignIcon namespace="shipping" name="truck" size={22} />}<span className="min-w-0 flex-1"><span className="block font-medium">{item.courier_name}</span><span className="block text-xs text-[#808080]">{item.service_name}{item.checkout_selected ? " · Original checkout choice" : ""}</span><span className="block text-xs text-[#808080]">{item.estimated_delivery_min_days != null && `${item.estimated_delivery_min_days}–${item.estimated_delivery_max_days ?? item.estimated_delivery_min_days} days`}</span></span><span className="shrink-0">{orderMoney(orderNumber(item.current_shipping_fee), item.currency)}</span></button>
        {rateId === item.rate_id && <div className="space-y-3 border-t border-[#E4E4E4] p-4">
          {item.adjustment === "additional_charge" && <p className="text-[#7E2D02]">Additional {orderMoney(orderNumber(item.difference), item.currency)} requires buyer approval before booking.</p>}
          {item.adjustment === "refund" && <p className="text-[#2BAC47]">The backend will refund the fee reduction to the buyer wallet when confirmed.</p>}
          {loading && <p role="status">Loading courier options…</p>}
          {method === "pickup" && pickup && <><p className="font-medium">Pickup date &amp; time</p><div className="flex flex-wrap gap-2">{pickup.pickup_options.map(option => <button key={option.option_id} type="button" disabled={disabled} aria-pressed={optionId === option.option_id} onClick={() => setOptionId(option.option_id)} className={cn(salesOutlineButton, optionId === option.option_id && "border-[#F75803] bg-[#FFEEE6] text-[#F75803]")}>{option.label}</button>)}</div>{!pickup.pickup_options.length && <p className="text-[#808080]">{pickup.selection_required ? "No pickup slots available. Reload rates or choose drop-off/manual delivery." : "This courier does not require a pickup slot selection."}</p>}</>}
          {method === "dropoff" && dropoff && <><p className="font-medium">Courier drop-off location</p>{dropoff.locations.map(location => <button type="button" key={location.location_id} disabled={disabled} aria-pressed={optionId === location.location_id} onClick={() => setOptionId(location.location_id)} className={cn("block w-full rounded-lg border p-3 text-left", optionId === location.location_id ? "border-[#F75803] bg-[#FFEEE6]" : "border-[#E4E4E4]")}><span className="block font-medium">{location.name}</span><span className="block text-xs text-[#808080]">{location.address}</span></button>)}{!dropoff.locations.length && <p className="text-[#808080]">No drop-off locations available. Choose another method or reload rates.</p>}</>}
        </div>}
      </div>)}{!prepared.rates.length && <p className="text-[#808080]">No courier rates available. Reload or choose manual delivery.</p>}</div>}
      {actions.includes("confirm") && <footer className="fixed inset-x-0 bottom-0 z-20 flex h-20 items-center justify-end border-t border-[#E4E4E4] bg-white px-4 md:left-[226px] md:px-8"><button type="button" onClick={() => void confirm()} disabled={disabled || !canConfirm || order.requires_shipping_fee_approval} className={salesButton}>{method === "pickup" ? "Confirm & ship" : "Create drop-off booking"}</button></footer>}
    </> : <div className="space-y-4">
      <p className="text-[#808080]">Save these details after physical handover to your courier. Accepted shipping fee: {orderMoney(orderNumber(shipment.checkout_shipping_fee), currency)}.</p>
      {([{ key: "courier_name", label: "Courier name" }, { key: "courier_address", label: "Courier address" }, { key: "courier_phone_number", label: "Courier phone number" }, { key: "tracking_number", label: "Tracking ID" }, { key: "shipping_fee", label: "Shipping price ($)" }, { key: "tracking_url", label: "Tracking URL (optional)" }] as const).map(field => <label key={field.key} className="block"><span className="mb-1 block font-medium">{field.label}</span><input aria-label={field.label} value={manual[field.key]} onChange={event => setManual(previous => ({ ...previous, [field.key]: event.target.value }))} disabled={disabled || !actions.includes("manual_dropoff")} inputMode={field.key === "shipping_fee" ? "decimal" : "text"} className={salesInput} /></label>)}
      {actions.includes("manual_dropoff") && <footer className="fixed inset-x-0 bottom-0 z-20 flex h-20 items-center justify-end border-t border-[#E4E4E4] bg-white px-4 md:left-[226px] md:px-8"><button type="button" disabled={disabled || order.requires_shipping_fee_approval} onClick={() => void handover()} className={salesButton}>Save shipping details</button></footer>}
    </div>}
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-[#C83532]">{error}</p>}
    {outcome && <div role="status" className={cn("rounded-lg p-4", outcome.status === "buyer_approval_required" ? "bg-[#FFEEE6] text-[#7E2D02]" : "bg-[#F1F8F2] text-[#2BAC47]")}>
      {outcome.status === "booked" ? "Courier booking confirmed. The shipment remains ready until physical handover." : outcome.status === "buyer_approval_required" ? `Waiting for buyer approval of ${orderMoney(orderNumber(outcome.additional_amount), outcome.currency)}. Approval expires ${outcome.expires_at || "at the time shown in order details"}.` : outcome.status === "in_transit" ? "Manual handover saved. Shipment is in transit." : `Shipment status: ${outcome.status.replace(/_/g, " ")}.`}
      {outcome.amount_refunded != null && <p>Buyer wallet refund: {orderMoney(orderNumber(outcome.amount_refunded), outcome.currency)}</p>}{outcome.buyer_refund_amount != null && <p>Buyer wallet refund: {orderMoney(orderNumber(outcome.buyer_refund_amount), outcome.currency)}</p>}
    </div>}
  </section>;
}
