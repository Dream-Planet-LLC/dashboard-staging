"use client";

import { useEffect, useRef, useState } from "react";
import { fulfillmentApi } from "@/lib/fulfillmentApi";
import { orderNumber } from "@/lib/ordersApi";
import { isSelectableDropoffLocation, pickupSelectionValid } from "@/lib/shippingOptions";
import { DropoffOptions, HandoverType, OrderDetail, PickupOptions, PreparedShipping, ShipmentActionResult, ShipmentGroup } from "@/types/fulfillment";
import { FulfillmentOrderView } from "@/hooks/useFulfillmentOrder";
import { ShippingBookingLayout } from "./ShippingBookingLayout";

type Method = HandoverType | "tracking";
export function ShipmentBooking({ order, shipment, view }: { order: OrderDetail; shipment: ShipmentGroup; view: FulfillmentOrderView }) {
  const [method, setMethod] = useState<Method>(shipment.handover_type === "manual_dropoff" ? "tracking" : shipment.handover_type === "dropoff" ? "dropoff" : "pickup");
  const [prepared, setPrepared] = useState<PreparedShipping>();
  const [rateId, setRateId] = useState("");
  const [pickup, setPickup] = useState<PickupOptions>();
  const [dropoff, setDropoff] = useState<DropoffOptions>();
  const [optionId, setOptionId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [outcome, setOutcome] = useState<ShipmentActionResult>();
  const [manual, setManual] = useState({ courier_name: shipment.courier?.name || "", courier_address: shipment.courier?.address || "", courier_phone_number: shipment.courier?.phone_number || "", tracking_number: shipment.external_tracking_number || "", shipping_fee: shipment.handover_type === "manual_dropoff" ? String(shipment.shipping_fee ?? "") : "", tracking_url: shipment.external_tracking_url || "" });
  const request = useRef(0);
  const reading = useRef(false);
  const attempted = useRef<Method>();
  const mounted = useRef(true);
  const actions = shipment.allowed_actions || [];
  useEffect(() => { if (outcome?.status === "buyer_approval_required" && ["booked", "in_transit", "delivered", "cancelled"].includes(shipment.status || "")) setOutcome(undefined); }, [outcome, shipment.status]);
  const disabled = view.blocked || loading;
  const currency = shipment.currency || "USD";
  const rate = prepared?.rates.find(item => item.rate_id === rateId);
  const completed = !!shipment.external_shipment_id || ["booked", "in_transit", "delivered", "cancelled", "cancellation_pending"].includes(shipment.status || "") || !!outcome && ["booked", "in_transit"].includes(outcome.status);
  const canPrepare = actions.includes("prepare") && !order.requires_shipping_fee_approval && !completed;
  const changeMethod = (value: Method) => { if (value === method || disabled || completed) return; request.current++; attempted.current = undefined; setMethod(value); setPrepared(undefined); setRateId(""); setPickup(undefined); setDropoff(undefined); setOptionId(""); setError(""); setOutcome(undefined); };
  const prepare = async () => {
    if (method === "tracking" || disabled || !canPrepare) return;
    const sequence = ++request.current;
    attempted.current = method;
    setError(""); setOutcome(undefined); setPrepared(undefined); setRateId(""); setPickup(undefined); setDropoff(undefined); setOptionId("");
    const result = await view.perform(() => fulfillmentApi.prepare(shipment.id, method));
    if (!mounted.current || sequence !== request.current) return;
    if (result) { if (!Array.isArray(result.rates) || result.type !== method || result.shipment_group_id !== shipment.id) setError("The server returned incomplete courier rates. Load rates again."); else setPrepared(result); }
  };
  const prepareRef = useRef(prepare);
  prepareRef.current = prepare;
  useEffect(() => {
    if (method !== "tracking" && canPrepare && !view.blocked && attempted.current !== method) void prepareRef.current();
  }, [method, canPrepare, view.blocked]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const chooseRate = async (value: string) => {
    if (reading.current || disabled || completed || order.requires_shipping_fee_approval || method === "tracking" || !prepared?.rates.some(item => item.rate_id === value)) return;
    reading.current = true; const sequence = ++request.current;
    setRateId(value); setOptionId(""); setPickup(undefined); setDropoff(undefined); setError(""); setLoading(true);
    try {
      if (method === "pickup") { const data = await fulfillmentApi.pickupOptions(shipment.id, value); if (sequence === request.current) setPickup(data); }
      else { const data = await fulfillmentApi.dropoffLocations(shipment.id, value); if (sequence === request.current) setDropoff(data); }
    } catch (error) { if (sequence === request.current) { setError(error instanceof Error ? error.message : "Unable to load courier options. Reload rates."); setPrepared(undefined); setRateId(""); view.reload(); } }
    finally { reading.current = false; if (sequence === request.current) setLoading(false); }
  };
  const canConfirm = !completed && !order.requires_shipping_fee_approval && method !== "tracking" && !!rate && actions.includes("confirm") && (method === "pickup" ? pickupSelectionValid(pickup, optionId) : !!dropoff?.locations.some(option => option.location_id === optionId && isSelectableDropoffLocation(option)));
  const confirm = async () => {
    if (!canConfirm || disabled) return;
    const result = await view.perform(() => fulfillmentApi.confirm(shipment.id, { type: method, rate_id: rateId, ...(method === "pickup" && optionId ? { pickup_option_id: optionId } : {}), ...(method === "dropoff" ? { dropoff_location_id: optionId } : {}) }));
    if (result) setOutcome(result);
    else { setPrepared(undefined); setRateId(""); setOptionId(""); setPickup(undefined); setDropoff(undefined); }
  };
  const handover = async () => {
    if (disabled || completed || order.requires_shipping_fee_approval || !actions.includes("manual_dropoff")) return;
    setError("");
    const fee = Number(manual.shipping_fee), accepted = orderNumber(shipment.checkout_shipping_fee);
    if (!manual.shipping_fee.trim() || accepted === null || !Number.isFinite(fee) || fee < 0 || fee > accepted) { setError("Enter the actual shipping fee, no higher than the accepted checkout fee."); return; }
    if (currency !== "USD") { setError("Manual delivery requires a USD shipment."); return; }
    const result = await view.perform(() => fulfillmentApi.manual(shipment.id, { ...manual, shipping_fee: fee, currency: "USD" }));
    if (result) setOutcome(result);
  };
  return <ShippingBookingLayout order={order} shipment={shipment} view={view} method={method} prepared={prepared} rateId={rateId} pickup={pickup} dropoff={dropoff} optionId={optionId} loading={loading} error={error} outcome={outcome} manual={manual} canPrepare={canPrepare} canConfirm={canConfirm} completed={completed} onMethod={changeMethod} onPrepare={prepare} onRate={chooseRate} onOption={setOptionId} onManual={(key, value) => setManual(previous => ({ ...previous, [key]: value }))} onConfirm={confirm} onHandover={handover} />;
}
