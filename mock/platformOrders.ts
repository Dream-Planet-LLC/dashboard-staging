import { PlatformOrder } from "@/types/platformOrders";

// Sample content from orderrrr.figcraft; the existing API feeds Third-party orders.
export const platformOrderPreview = {
  count: 89,
  stats: [
    { label: "Total orders", value: "232K", icon: "package" },
    { label: "Processing", value: "34", icon: "hourglass" },
    { label: "In transit", value: "78", icon: "truck-orange" },
  ],
};

export const platformOrders: PlatformOrder[] = [
  { key: "sunset-hoodie", name: "Sunset Breeze Hoodie", category: "Bomber Jacket", status: "PENDING" },
  { key: "ocean-shirt", name: "Ocean Wave T-Shirt", category: "Denim Jeans", status: "PROCESSING" },
  { key: "crimson-jacket", name: "Crimson Peak Jacket", category: "Leather Boots", status: "SHIPPED", booking: {
    confirmation: "Your booking is confirmed!. Your booking is scheduled for 20 November at 10:00 AM.",
    recipient: "Adaeze Okafor", address: "Jane Doe, 12 Freedom Street, Lekki Phase 1, Lagos 106104",
    courier: "DHL Express", method: "Scheduled pickup", pickup: "Thu, 19 Nov · 13:00 – 15:00", reference: "Ref: ZX9Q-4721",
  } },
  { key: "golden-sweater", name: "Golden Hour Sweater", category: "Silk Scarf", status: "DELIVERED" },
  { key: "forest-parka", name: "Forest Trail Parka", category: "Trench Coat", status: "PENDING" },
  { key: "arctic-beanie", name: "Arctic Chill Beanie", category: "Wool Sweater", status: "PENDING" },
].map(order => ({ ...order, price: 245, orderId: "#ORD-4590", date: "2026-11-11T10:42:00" })) as PlatformOrder[];
