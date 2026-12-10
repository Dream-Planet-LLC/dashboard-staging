import { ReactNode } from "react";
import { addressText, orderMoney, orderNumber } from "@/lib/ordersApi";
import { OrderDetail, ShipmentGroup } from "@/types/fulfillment";
import { DesignIcon } from "./DesignIcon";

export function ShippingSummaryField({ label, icon, children }: { label: string; icon: string; children: ReactNode }) {
  return <div className="flex flex-col gap-2">
    <p className="text-xs leading-4 text-[#808080]">{label}</p>
    <div className="flex items-start gap-2"><span className="flex h-6 shrink-0 items-center"><DesignIcon namespace="shipping" name={icon} /></span><div className="min-w-0 flex-1 break-words">{children}</div></div>
  </div>;
}

export function ShippingSummary({ order, shipment, method, courier, pickupLabel, location, tracking, shippingFee, notice, onClose }: {
  order: OrderDetail; shipment: ShipmentGroup; method: "pickup" | "dropoff" | "tracking";
  courier?: string; pickupLabel?: string; location?: string; tracking?: string;
  shippingFee: number | null; notice?: ReactNode; onClose: () => void;
}) {
  const currency = shipment.currency || "USD";
  const items = shipment.items_snapshot || [];
  const amounts = items.map(item => { const price = orderNumber(item.unit_price); return price === null ? null : price * item.quantity; });
  const subtotal = items.length > 0 && amounts.every(amount => amount !== null) ? amounts.reduce<number>((sum, amount) => sum + (amount || 0), 0) : null;
  const total = subtotal !== null && shippingFee !== null ? subtotal + shippingFee : null;
  const trackingUrl = shipment.external_tracking_url;
  return <aside aria-label="Order summary" className="min-w-0 rounded-lg border border-[#E4E4E4] bg-white">
    <div className="flex h-20 items-center justify-between gap-3 px-6 py-6">
      <h2 className="text-xl font-medium leading-7">Order summary</h2>
      <button type="button" aria-label="Close order summary" onClick={onClose} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#F1F1F1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F75803]"><DesignIcon namespace="shipping" name="close" /></button>
    </div>
    <div className="flex flex-col gap-6 px-6 pb-6">
      <div className="flex flex-col gap-4">{items.map((item, index) => <div key={index} className={index ? "border-t border-[#E4E4E4]/50 pt-4" : ""}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            {item.cover_image ? <img src={item.cover_image} alt={item.title} className="h-12 w-12 shrink-0 rounded-[2px] object-cover" /> : <span aria-hidden="true" className="h-12 w-12 shrink-0 rounded-[2px] bg-[#E4E4E4]" />}
            <div className="min-w-0"><p className="font-medium leading-5 tracking-[-0.015em]">{item.title}</p><p className="text-[#A4A4A4]">{[item.color, item.size, `Qty ${item.quantity}`].filter(Boolean).join(" · ")}</p></div>
          </div>
          <span className="shrink-0">{orderMoney(amounts[index], currency)}</span>
        </div>
      </div>)}{!items.length && <p className="text-[#808080]">No item details available.</p>}</div>
      <div className="-mx-6 border-t border-[#E4E4E4]/50" />
      <div className="flex flex-col gap-4">
        <ShippingSummaryField label="Ship to" icon="map-pin">{[shipment.delivery_address_snapshot?.contact_name, addressText(shipment.delivery_address_snapshot)].filter(Boolean).join(", ") || "Not available"}</ShippingSummaryField>
        {courier && <ShippingSummaryField label="Courier" icon="truck">{courier}</ShippingSummaryField>}
        <ShippingSummaryField label="Method" icon="package">{method === "pickup" ? "Scheduled pickup" : method === "dropoff" ? "Courier drop-off" : "Provide tracking"}</ShippingSummaryField>
        {method === "pickup" && <ShippingSummaryField label="Pickup" icon="calendar">{pickupLabel || "Choose a date & time"}</ShippingSummaryField>}
        {location && <ShippingSummaryField label="Courier address" icon="warehouse">{location}</ShippingSummaryField>}
        {tracking && <ShippingSummaryField label="Tracking ID" icon="barcode">{tracking}</ShippingSummaryField>}
        {shipment.external_shipment_id && <ShippingSummaryField label="Booking reference" icon="calendar">Ref: {shipment.external_shipment_id}</ShippingSummaryField>}
        {trackingUrl && /^https?:\/\//i.test(trackingUrl) && <a href={trackingUrl} target="_blank" rel="noopener noreferrer" className="text-[#F75803] underline">Track shipment</a>}
        {shipment.external_label_url && /^https?:\/\//i.test(shipment.external_label_url) && <a href={shipment.external_label_url} target="_blank" rel="noopener noreferrer" className="text-[#F75803] underline">Shipping label</a>}
      </div>
      <div className="-mx-6 border-t border-[#E4E4E4]/50" />
      <div className="flex flex-col gap-4">
        <dl className="space-y-2"><div className="flex justify-between gap-3"><dt className="text-[#A4A4A4]">{method === "tracking" ? "Shipping (paid separately)" : "Shipping"}</dt><dd className="font-medium">{orderMoney(shippingFee, currency)}</dd></div><div className="flex justify-between gap-3"><dt className="text-[#A4A4A4]">Items ({items.reduce((sum, item) => sum + item.quantity, 0)})</dt><dd className="font-medium">{orderMoney(subtotal, currency)}</dd></div></dl>
        <div className="border-t border-[#E4E4E4]/50" />
        <div className="flex justify-between gap-3 text-base font-medium"><span>Shipment total</span><span>{orderMoney(total, currency)}</span></div>
        <p className="text-xs leading-4 text-[#808080]">Order total paid: {orderMoney(orderNumber(order.payment_summary.total_paid), currency)}</p>
        {notice}
      </div>
    </div>
  </aside>;
}
