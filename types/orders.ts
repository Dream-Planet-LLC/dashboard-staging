export const orderStatuses = ["incoming", "processing", "ready_for_pickup", "in_transit", "delivered", "cancelled"] as const;
export type OrderStatus = typeof orderStatuses[number];
export type OrderSource = "dreamplanet" | "creator" | "printful" | "digital";
export type ThirdPartySource = Exclude<OrderSource, "dreamplanet">;
export type OrderMoney = number | string | null;

export interface OrderStatistics {
  total_orders: number;
  total_incoming_orders: number;
  total_processing_orders: number;
  total_ready_for_pickup_orders: number;
  total_in_transit_orders: number;
  total_delivered_orders: number;
  total_cancelled_orders: number;
}
export interface AddressSnapshot {
  delivery_address?: AddressSnapshot | null;
  formatted_address?: string | null;
  contact_name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  address1?: string | null;
  address2?: string | null;
  city?: string | null;
  state?: string | null;
  state_code?: string | null;
  zip_code?: string | null;
  country?: string | null;
  country_code?: string | null;
  phone_number?: string | null;
  email?: string | null;
  [key: string]: unknown;
}
export interface OrderShipment {
  status?: string | null;
  currency?: string | null;
  provider_key?: string | null;
  handover_type?: string | null;
  external_shipment_id?: string | number | null;
  external_tracking_url?: string | null;
  external_tracking_number?: string | null;
  external_label_url?: string | null;
  pickup_address_snapshot?: AddressSnapshot | null;
  delivery_address_snapshot?: AddressSnapshot | null;
  ready_at?: string | null;
  prepared_at?: string | null;
  booked_at?: string | null;
  cancelled_at?: string | null;
  [key: string]: unknown;
}
export interface OrderDto {
  order_id: number;
  amount_spent: OrderMoney;
  no_of_stores_ordered_from: number;
  items_status_summary?: string | null;
  date: string;
  status: string;
  fulfillment_source: OrderSource;
  buyer?: { name?: string | null; username?: string | null; image?: string | null; subscription_type?: string | null; verification_type?: string | null } | null;
  shipping_address?: AddressSnapshot | string | null;
  items: {
    image?: string | null;
    name: string;
    amount: OrderMoney;
    creator_username?: string | null;
    status: string;
    date_ordered?: string | null;
    category?: { id: number; name: string }[] | null;
    quantity?: number | null;
    catalog_listing_id?: number | null;
    catalog_variant_id?: string | null;
    [key: string]: unknown;
  }[];
  payment_summary?: { subtotal: OrderMoney; shipping_fee: OrderMoney; total_paid: OrderMoney } | null;
  order?: {
    subtotal?: OrderMoney;
    shipping_fee?: OrderMoney;
    total_amount?: OrderMoney;
    payment_status?: string | null;
    payment_method?: string | null;
    tracking_url?: string | null;
    tracking_number?: string | null;
    createdAt?: string | null;
    paid_at?: string | null;
    accepted_at?: string | null;
    order_fees?: { fees?: { name: string; price: OrderMoney }[]; user_total?: OrderMoney } | null;
    [key: string]: unknown;
  } | null;
  shipment?: OrderShipment | null;
  allowed_actions?: string[];
  [key: string]: unknown;
}
export interface DashboardOrder {
  id: string;
  orderId: string;
  amount: number | null;
  numberOfStores: number;
  status: string;
  source: OrderSource;
  date: string;
  currency: string;
  customer: { name: string; username: string; avatar?: string; tier: string };
  shippingAddress: string;
  recipient: AddressSnapshot | null;
  items: { id: string; image?: string; name: string; price: number | null; quantity: number | null; creator: string; status: string; date?: string; categories: { id: number; name: string }[] }[];
  paymentSummary: { subtotal: number | null; shippingFee: number | null; totalPaid: number | null };
  orderFees: { fees: { name: string; price: number | null }[] };
  shipment: OrderShipment | null;
  raw: OrderDto;
}
export interface OrdersPageData {
  docs: DashboardOrder[];
  totalDocs: number;
  limit: number;
  page: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  nextPage: number | null;
  prevPage: number | null;
  pagingCounter: number;
  offset: number;
  statistics: OrderStatistics;
}
export interface OrderFilters { search: string; status: "all" | OrderStatus; category: string; page: number }
