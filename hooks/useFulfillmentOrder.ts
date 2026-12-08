"use client";

import { useEffect, useRef, useState } from "react";
import { fulfillmentApi } from "@/lib/fulfillmentApi";
import { OrdersError } from "@/lib/ordersApi";
import { useCatalogQuery } from "./useCatalogQuery";

export function useFulfillmentOrder(orderId: string, onUpdated?: () => void) {
  const query = useCatalogQuery(`fulfillment-order-${orderId}`, async signal => {
    const detail = await fulfillmentApi.detail(orderId, signal);
    const queue = detail.fulfillment_source === "dreamplanet" ? await fulfillmentApi.orderShipments(orderId, signal) : [];
    return { ...detail, shipment_groups: detail.shipment_groups.map(group => {
      const row = queue.find(item => item.id === group.id);
      return row ? { ...group, status: row.status, order_status: row.order_status, allowed_actions: row.allowed_actions } : { ...group, allowed_actions: [] };
    }) };
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mustRefresh, setMustRefresh] = useState(false);
  const inFlight = useRef(false);
  const lastData = useRef(query.data);
  useEffect(() => { if (!query.loading && !query.error && query.data !== lastData.current) { lastData.current = query.data; setMustRefresh(false); } }, [query.data, query.loading, query.error]);
  const pending = !!query.data?.requires_shipping_fee_approval || query.data?.shipment_groups.some(group => group.status === "cancellation_pending");
  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => { if (document.visibilityState === "visible" && !inFlight.current) query.reload(); }, 15000);
    return () => clearInterval(timer);
  }, [pending, orderId]);
  const perform = async <T,>(action: () => Promise<T>): Promise<T | undefined> => {
    if (inFlight.current || query.loading || query.error || mustRefresh) return undefined;
    inFlight.current = true; setBusy(true); setError("");
    try { const result = await action(); query.reload(); onUpdated?.(); return result; }
    catch (error) {
      const details = error instanceof OrdersError ? error.details : undefined;
      setError([error instanceof Error ? error.message : "The action failed.", details?.code, ...(details?.errors?.map(field => `${field.path || "Field"}: ${field.msg || "Invalid value"}`) || []), ...(details?.missing_fields || [])].filter(Boolean).join(" · "));
      if (error instanceof OrdersError && (error.status === undefined || error.status >= 500)) setMustRefresh(true);
      query.reload(); onUpdated?.();
      return undefined;
    } finally { inFlight.current = false; setBusy(false); }
  };
  return { ...query, busy, actionError: error, blocked: busy || query.loading || !!query.error || mustRefresh, perform };
}
export type FulfillmentOrderView = ReturnType<typeof useFulfillmentOrder>;
