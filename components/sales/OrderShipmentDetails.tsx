import { DashboardOrder } from "@/types/orders";
import { addressText } from "@/lib/ordersApi";
import { DesignIcon } from "./DesignIcon";

export function OrderShipmentDetails({ order }: { order: DashboardOrder }) {
  const shipment = order.shipment;
  const trackingNumber = shipment?.external_tracking_number || order.raw.order?.tracking_number;
  const trackingUrl = shipment?.external_tracking_url || order.raw.order?.tracking_url;
  const link = trackingUrl && /^https?:\/\//i.test(trackingUrl) ? trackingUrl : null;
  if (!shipment && !trackingNumber && !link) return null;
  const fields = [
    { label: "Shipment status", value: shipment?.status?.replace(/_/g, " "), icon: "booking-package" },
    { label: "Courier", value: shipment?.provider_key?.replace(/_/g, " "), icon: "truck" },
    { label: "Method", value: shipment?.handover_type?.replace(/_/g, " "), icon: "booking-package" },
    { label: "Shipment reference", value: shipment?.external_shipment_id, icon: "reference" },
    { label: "Tracking number", value: trackingNumber, icon: "reference" },
    { label: "Pickup address", value: addressText(shipment?.pickup_address_snapshot), icon: "map-pin" },
  ].filter(field => field.value !== null && field.value !== undefined && field.value !== "");
  return <section className="border-t border-[#F1F1F1] p-6">
    <h3 className="font-medium leading-5 text-[#808080]">Shipment details</h3>
    <div className="mt-4 space-y-4">{fields.map(field => <div key={field.label}><h4 className="mb-1 text-[12px] text-[#808080]">{field.label}</h4><p className="flex items-start gap-2 break-words"><DesignIcon namespace="orders" name={field.icon} size={20} className="mt-0.5" /><span className="min-w-0">{field.value}</span></p></div>)}</div>
    {link && <a href={link} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block break-all text-[#F75803] underline">Track shipment</a>}
  </section>;
}
