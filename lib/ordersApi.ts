import axios from "axios";
import authenticatedAxios from "./authenticatedApi";
import { AddressSnapshot, DashboardOrder, OrderDto, OrderFilters, OrderMoney, OrderSource, OrdersPageData, orderStatuses } from "@/types/orders";

export class OrdersError extends Error {
  constructor(message: string, public status?: number, public details?: { code?: string; errors?: { path?: string; msg?: string }[]; missing_fields?: string[] }) { super(message); this.name = "OrdersError"; }
}
export function orderNumber(value: OrderMoney | undefined): number | null {
  if (value == null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}
export function orderMoney(value: number | null, currency = "USD") {
  if (value == null) return "—";
  try { return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(value); }
  catch { return `${currency} ${value.toLocaleString("en-US", { maximumFractionDigits: 2 })}`; }
}
export function orderDate(value?: string | null) {
  if (!value || Number.isNaN(new Date(value).getTime())) return "—";
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
export function addressText(address?: AddressSnapshot | string | null): string {
  if (typeof address === "string") return address;
  if (!address) return "";
  return address.formatted_address || addressText(address.delivery_address) || [address.address1, address.address2, address.city, address.state || address.state_code, address.zip_code, address.country || address.country_code].filter(Boolean).join(", ");
}
export function mapOrder(dto: OrderDto): DashboardOrder {
  const address = typeof dto.shipping_address === "object" ? dto.shipping_address : null;
  const recipient = dto.shipment?.delivery_address_snapshot ?? address?.delivery_address ?? address ?? null;
  const username = dto.buyer?.username;
  return {
    id: String(dto.order_id), orderId: `#${dto.order_id}`, amount: orderNumber(dto.amount_spent), numberOfStores: dto.no_of_stores_ordered_from,
    status: dto.status, source: dto.fulfillment_source, date: dto.date, currency: dto.shipment?.currency || "USD",
    customer: { name: dto.buyer?.name || "Unknown buyer", username: username ? `@${username.replace(/^@/, "")}` : "", avatar: dto.buyer?.image || undefined, tier: dto.buyer?.subscription_type || "" },
    shippingAddress: addressText(dto.shipping_address) || addressText(recipient), recipient,
    items: (dto.items ?? []).map((item, index) => ({ id: `${dto.order_id}-${index}`, image: item.image || undefined, name: item.name, price: orderNumber(item.amount), quantity: item.quantity ?? null, creator: item.creator_username || "", status: item.status, date: item.date_ordered || undefined, categories: item.category ?? [] })),
    paymentSummary: { subtotal: orderNumber(dto.payment_summary?.subtotal ?? dto.order?.subtotal), shippingFee: orderNumber(dto.payment_summary?.shipping_fee ?? dto.order?.shipping_fee), totalPaid: orderNumber(dto.payment_summary?.total_paid) },
    orderFees: { fees: (dto.order?.order_fees?.fees ?? []).map(fee => ({ name: fee.name, price: orderNumber(fee.price) })) },
    shipment: dto.shipment ?? null, raw: dto,
  };
}
const positiveInteger = (value: number, max: number, label: string) => {
  if (!Number.isInteger(value) || value < 1 || value > max) throw new OrdersError(`${label} is invalid.`);
  return value;
};
export function ordersBody(source: OrderSource, filters: OrderFilters, perPage = 20) {
  if (!["dreamplanet", "creator", "printful", "digital"].includes(source)) throw new OrdersError("Order source is invalid.");
  if (filters.status !== "all" && !orderStatuses.includes(filters.status)) throw new OrdersError("Order status is invalid.");
  const search = filters.search.trim();
  if (search.length > 200) throw new OrdersError("Search must be 200 characters or fewer.");
  if (filters.category !== "all" && !/^\d+$/.test(filters.category)) throw new OrdersError("Category ID is invalid.");
  return {
    fulfillment_source: source,
    page: positiveInteger(filters.page, 2147483647, "Page"), perPage: positiveInteger(perPage, 100, "Page size"),
    ...(filters.status !== "all" ? { status: filters.status } : {}),
    ...(search ? { searchString: search } : {}),
    ...(filters.category !== "all" ? { category_id: positiveInteger(Number(filters.category), 2147483647, "Category ID") } : {}),
  };
}
export async function getOrders(source: OrderSource, filters: OrderFilters, signal?: AbortSignal): Promise<OrdersPageData> {
  const body = ordersBody(source, filters);
  const base = process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/+$/, "");
  if (!base) throw new OrdersError("The API URL is not configured.");
  try {
    const result = await authenticatedAxios.post<{ error: boolean; message: string; response: Omit<OrdersPageData, "docs"> & { docs: OrderDto[] } }>(`${base}/admin/get-all-orders`, body, { signal });
    if (result.data.error) throw new OrdersError(result.data.message || "Unable to load orders.", result.status);
    const data = result.data.response;
    if (!data || !Array.isArray(data.docs) || !data.statistics) throw new OrdersError("The server returned an incomplete orders response.");
    return { ...data, docs: data.docs.map(mapOrder) };
  } catch (error) {
    if (axios.isCancel(error)) throw error;
    if (axios.isAxiosError<{ message?: string }>(error)) throw new OrdersError(error.response?.data?.message || "Unable to reach the server. Please try again.", error.response?.status);
    throw error;
  }
}
