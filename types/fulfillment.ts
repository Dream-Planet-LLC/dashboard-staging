import { AddressSnapshot, OrderMoney, OrderSource, OrderShipment } from "./orders";

export type HandoverType = "pickup" | "dropoff";
export type ShipmentGroup = OrderShipment & {
  id: number; order_id: number; fulfillment_source: OrderSource; order_status?: string;
  allowed_actions?: string[]; checkout_shipping_fee?: OrderMoney; shipping_fee?: OrderMoney;
  items_snapshot?: { title: string; size?: string; color?: string; quantity: number; unit_price: OrderMoney; cover_image?: string; package_id?: number; package_name?: string }[];
  courier?: { name?: string | null; service_name?: string | null; address?: string | null; phone_number?: string | null } | null;
  selected_handover?: { type?: string; rate_id?: string; pickup_option?: PickupOption; dropoff_location?: DropoffLocation } | null;
};
export type OrderDetail = {
  id: number; status: string; fulfillment_source: OrderSource; createdAt: string; current_milestone?: string;
  user_id?: number; payment_status?: string; payment_method?: string; shipping_info?: AddressSnapshot | null; tracking_url?: string | null; tracking_number?: string | null;
  fulfillment_provider?: string | null; fulfillment_status?: string | null; fulfillment_order_id?: string | number | null;
  items: { id: number; creator_id?: number | null; store_item_id?: number | null; variant_id?: string | null; status?: string; item_title: string; quantity: number; size?: string | null; color?: string | null; unit_price: OrderMoney; line_total?: OrderMoney; image?: string | null; cover_image?: string | null;
    fulfillment_snapshot?: { catalog_listing_id?: number; catalog_variant_id?: string; print_artwork_image?: string | null; product_mockup_image?: string | null; image?: string; categories?: { id: number; name: string }[] } }[];
  shipment_groups: ShipmentGroup[]; allowed_actions: string[];
  tracking: { current_milestone?: string; milestones: { id: number; milestone: string; occurred_at: string; source: string; is_inferred: boolean }[];
    production_estimate?: { min_days: number; max_days: number } | null; delivery_estimate?: { min_days: number; max_days: number } | null; tracking_number?: string | null; tracking_url?: string | null };
  payment_summary: { subtotal: OrderMoney; checkout_shipping_fee: OrderMoney; current_shipping_fee: OrderMoney; service_fee: OrderMoney; cashback: OrderMoney; total_paid: OrderMoney };
  requires_shipping_fee_approval: boolean; pending_shipping_fee_approval_count?: number; order_approval_summary?: Record<string, unknown>;
  order_approvals: { id: number; status?: string; additional_amount?: OrderMoney; expires_at?: string; [key: string]: unknown }[];
  refunds: { id: number; method: string | null; amount: OrderMoney; currency: string; status: string; reason?: string | null; createdAt?: string }[];
};
export type FulfillmentPage<T> = { docs: T[]; totalDocs: number; page: number; limit: number; totalPages: number; hasNextPage: boolean; hasPrevPage: boolean };
export type OrderActivity = { id: number; actor_type: string; admin_name_snapshot?: string | null; actor_user_id?: number | null; event_type: string; before_values?: Record<string, unknown>; after_values?: Record<string, unknown>; reason?: string | null; createdAt: string };
export type CourierRate = { rate_id: string; courier_name: string; service_name: string; checkout_selected: boolean; checkout_shipping_fee: OrderMoney; current_shipping_fee: OrderMoney; difference: OrderMoney; adjustment: "none" | "additional_charge" | "refund"; currency: string; estimated_delivery_min_days?: number; estimated_delivery_max_days?: number };
export type PreparedShipping = { shipment_group_id: number; type: HandoverType; provider: string; rates: CourierRate[] };
export type PickupOption = { option_id: string; label?: string | null; pickup_date?: string | null; date?: string | null; start_time?: string | null; end_time?: string | null; time_from?: string | null; time_to?: string | null; [key: string]: unknown };
export type DropoffLocation = { location_id: string; name: string; address: string; [key: string]: unknown };
export type PickupOptions = { provider: string; selection_required: boolean; pickup_options: PickupOption[] };
export type DropoffOptions = { provider: string; locations: DropoffLocation[] };
export type ShipmentActionResult = { status: string; shipment_group_id?: number; currency?: string; wallet_refund_amount?: OrderMoney; buyer_refund_amount?: OrderMoney; refund_method?: string | null; amount_refunded?: OrderMoney; amount_charged?: OrderMoney; approval_id?: number; checkout_shipping_fee?: OrderMoney; current_shipping_fee?: OrderMoney; additional_amount?: OrderMoney; expires_at?: string; [key: string]: unknown };
export type ManualHandover = { courier_name: string; courier_address: string; courier_phone_number: string; tracking_number: string; shipping_fee: number; currency: "USD"; tracking_url?: string };
