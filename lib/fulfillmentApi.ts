import axios from "axios";
import authenticatedAxios from "./authenticatedApi";
import { numericId } from "./catalogApi";
import { OrdersError } from "./ordersApi";
import { OrderStatus, orderStatuses } from "@/types/orders";
import { DropoffOptions, FulfillmentPage, HandoverType, ManualHandover, OrderActivity, OrderDetail, PickupOptions, PreparedShipping, ShipmentActionResult, ShipmentGroup } from "@/types/fulfillment";

type ErrorBody = { error: boolean; message: string; code?: string; errors?: { path?: string; msg?: string }[]; missing_fields?: string[] };
async function post<T>(route: string, body: object, signal?: AbortSignal, timeout?: number): Promise<T> {
  const base = process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/+$/, "");
  if (!base) throw new OrdersError("The API URL is not configured.");
  try {
    const result = await authenticatedAxios.post<ErrorBody & { response: T }>(`${base}/admin/${route}`, body, { signal, ...(timeout ? { timeout } : {}) });
    if (result.data.error || result.data.response == null) throw new OrdersError(result.data.message || "The action could not be confirmed.", result.data.error ? result.status : undefined, result.data);
    return result.data.response;
  } catch (error) {
    if (axios.isCancel(error)) throw error;
    if (axios.isAxiosError<ErrorBody>(error)) throw new OrdersError(error.response?.data?.message || (error.code === "ECONNABORTED" ? "Courier information took too long to load. Reload courier rates or choose another shipping method." : "Unable to reach the server. Refresh the order before retrying."), error.response?.status, error.response?.data);
    throw error;
  }
}
const id = (value: string | number) => numericId(String(value));
const pageBody = (page = 1, perPage = 20) => {
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(perPage) || perPage < 1 || perPage > 100) throw new OrdersError("Pagination is invalid.", 400);
  return { page, perPage };
};
const handover = (type: HandoverType) => { if (type !== "pickup" && type !== "dropoff") throw new OrdersError("Choose pickup or drop-off.", 400); return type; };
const required = (value: string, label: string) => { if (!value.trim()) throw new OrdersError(`${label} is required.`, 400); return value.trim(); };
const providerId = (value: unknown) => typeof value === "string" && !!value.trim();
export const fulfillmentApi = {
  async detail(orderId: string | number, signal?: AbortSignal) {
    const data = await post<Omit<OrderDetail, "shipment_groups"> & { shipment_groups?: ShipmentGroup[] | null }>("orders/get-by-id", { order_id: id(orderId) }, signal);
    // Third-party providers can fulfill directly without a local shipment group.
    const external = ["creator", "printful", "digital"].includes(data.fulfillment_source);
    const groups = external && data.shipment_groups == null ? [] : data.shipment_groups;
    if (!Array.isArray(data.items) || !Array.isArray(groups) || !Array.isArray(data.allowed_actions) || !data.payment_summary || !Array.isArray(data.tracking?.milestones) || !Array.isArray(data.refunds) || !Array.isArray(data.order_approvals)) throw new OrdersError("The server returned incomplete order details.");
    return { ...data, shipment_groups: groups };
  },
  async queue(filters: { page?: number; perPage?: number; orderId?: string | number; status?: "all" | OrderStatus } = {}, signal?: AbortSignal) {
    if (filters.status && filters.status !== "all" && !orderStatuses.includes(filters.status)) throw new OrdersError("Order status is invalid.", 400);
    const data = await post<FulfillmentPage<ShipmentGroup>>("order-shipments/get-all", { ...pageBody(filters.page, filters.perPage), ...(filters.orderId != null ? { order_id: id(filters.orderId) } : {}), ...(filters.status && filters.status !== "all" ? { status: filters.status } : {}) }, signal);
    if (!Array.isArray(data.docs)) throw new OrdersError("The server returned incomplete shipment data.");
    return data;
  },
  async orderShipments(orderId: string | number, signal?: AbortSignal) {
    const rows: ShipmentGroup[] = [];
    for (let page = 1; ; page++) { const data = await fulfillmentApi.queue({ orderId, page, perPage: 100 }, signal); rows.push(...data.docs); if (!data.hasNextPage) return rows; }
  },
  activity: (orderId: string | number, page = 1, signal?: AbortSignal) => post<FulfillmentPage<OrderActivity>>("orders/activity", { order_id: id(orderId), ...pageBody(page) }, signal),
  status: (shipmentId: number, status: "processing" | "ready_for_pickup") => {
    if (status !== "processing" && status !== "ready_for_pickup") throw new OrdersError("Only processing and ready for pickup can be submitted.", 400);
    return post<OrderDetail>("order-shipments/update-status", { shipment_group_id: id(shipmentId), status });
  },
  prepare: (shipmentId: number, type: HandoverType) => post<PreparedShipping>("order-shipments/prepare", { shipment_group_id: id(shipmentId), type: handover(type) }, undefined, 30000),
  async pickupOptions(shipmentId: number, rateId: string) {
    const data = await post<PickupOptions>("order-shipments/pickup-slots", { shipment_group_id: id(shipmentId), rate_id: required(rateId, "Courier rate") }, undefined, 30000);
    if (typeof data.selection_required !== "boolean" || !Array.isArray(data.pickup_options) || data.pickup_options.some(option => !option || !providerId(option.option_id))) throw new OrdersError("The server returned incomplete pickup options. Reload courier rates.");
    return data;
  },
  async dropoffLocations(shipmentId: number, rateId: string) {
    const data = await post<DropoffOptions>("order-shipments/dropoff-locations", { shipment_group_id: id(shipmentId), rate_id: required(rateId, "Courier rate") }, undefined, 30000);
    if (!Array.isArray(data.locations) || data.locations.some(location => !location || !providerId(location.location_id))) throw new OrdersError("The server returned incomplete drop-off locations. Reload courier rates.");
    return data;
  },
  confirm: (shipmentId: number, selection: { type: HandoverType; rate_id: string; pickup_option_id?: string; dropoff_location_id?: string }) => post<ShipmentActionResult>("order-shipments/confirm", {
    shipment_group_id: id(shipmentId), type: handover(selection.type), rate_id: required(selection.rate_id, "Courier rate"),
    ...(selection.type === "pickup" && selection.pickup_option_id ? { pickup_option_id: required(selection.pickup_option_id, "Pickup option") } : {}),
    ...(selection.type === "dropoff" ? { dropoff_location_id: required(selection.dropoff_location_id || "", "Drop-off location") } : {}),
  }),
  refresh: (shipmentId: number) => post<OrderDetail>("order-shipments/refresh", { shipment_group_id: id(shipmentId) }),
  manual: (shipmentId: number, fields: ManualHandover) => {
    if (fields.currency !== "USD" || !Number.isFinite(fields.shipping_fee) || fields.shipping_fee < 0 || Math.abs(fields.shipping_fee * 100 - Math.round(fields.shipping_fee * 100)) > 0.00001) throw new OrdersError("Enter a non-negative USD fee with up to two decimals.", 400);
    if (fields.tracking_url && !/^https?:\/\/\S+$/i.test(fields.tracking_url)) throw new OrdersError("Use an HTTP or HTTPS tracking URL.", 400);
    return post<ShipmentActionResult>("order-shipments/manual-dropoff", { shipment_group_id: id(shipmentId), courier_name: required(fields.courier_name, "Courier name"), courier_address: required(fields.courier_address, "Courier address"), courier_phone_number: required(fields.courier_phone_number, "Courier phone number"), tracking_number: required(fields.tracking_number, "Tracking number"), shipping_fee: fields.shipping_fee, currency: fields.currency, ...(fields.tracking_url ? { tracking_url: fields.tracking_url.trim() } : {}) });
  },
  delivered: (shipmentId: number) => post<ShipmentActionResult>("order-shipments/manual-dropoff/confirm-delivery", { shipment_group_id: id(shipmentId) }),
  cancel: (shipmentId: number, reason: string) => post<ShipmentActionResult>("order-shipments/cancel", { shipment_group_id: id(shipmentId), reason: required(reason, "Cancellation reason") }),
};
