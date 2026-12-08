import { OrderStatus } from "@/types/orders";

export const orderStatusLabels: Record<OrderStatus, string> = {
  incoming: "Incoming", processing: "Processing", ready_for_pickup: "Ready for pickup", in_transit: "In transit", delivered: "Delivered", cancelled: "Cancelled",
};
export function orderStatusLabel(status: string) {
  return orderStatusLabels[status.toLowerCase() as OrderStatus] || status.replace(/_/g, " ") || "Unknown";
}
export function OrderStatusBadge({ status, variant = "platform" }: { status: string; variant?: "platform" | "third-party" }) {
  const colors: Record<string, string> = { incoming: "#BF3100", processing: "#E08503", ready_for_pickup: "#2BAC47", in_transit: "#007BFF", delivered: "#2BAC47", cancelled: "#808080", shipped: "#007BFF", pending: "#BF3100" };
  const key = status.toLowerCase();
  if (variant === "third-party") { colors.processing = "#C83532"; colors.in_transit = colors.shipped = "#EF8943"; }
  return <span className="inline-flex whitespace-nowrap rounded px-2 py-1 text-[12px] font-medium uppercase leading-4 tracking-[0.06em] text-white" style={{ backgroundColor: colors[key] || "#808080" }}>{orderStatusLabel(status)}</span>;
}
