export type ListingStatus = "ACTIVE" | "ARCHIVED" | "DRAFT";

export type ListingMedia = { url: string; name: string; type: string; sizeBytes?: number; width?: number; height?: number; metadata?: Record<string, unknown> };
export type ListingCategory = { id: string; name: string; imageUrl: string; status: "PUBLISHED" | "ARCHIVED" };
export type ListingPickupAddress = {
  contact_name: string; address1: string; country_code: string; city?: string; city_name?: string; latitude: number; longitude: number;
  phone_number?: string | null; email?: string | null; address2?: string | null; formatted_address?: string | null;
  [key: string]: unknown;
};
export type ListingVariant = {
  id: string;
  size: string;
  color: string;
  price: number;
  stock: number;
  reserved: number;
  colorName?: string | null;
  priceOverride?: number | null;
  packageId?: number | null;
};
export type Listing = {
  id: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  status: ListingStatus;
  description: string;
  createdAt: string;
  createdBy: string;
  media: ListingMedia[];
  variants: ListingVariant[];
  activity: { title: string; date: string }[];
  categories?: ListingCategory[];
  basePrice?: number | null;
  priceMin?: number | null;
  priceMax?: number | null;
  availableUnits?: number;
  totalVariants?: number;
  totalColors?: number;
  unitsSold?: number;
  revenue?: number;
  pickupAddress?: ListingPickupAddress | null;
  productionMinDays?: number | null;
  productionMaxDays?: number | null;
};

export type ListingOrderStatus = "PROCESSING" | "PENDING" | "CANCELLED" | "SHIPPED" | "DELIVERED";
export type ListingOrder = {
  id: string;
  customer: string;
  color: string;
  size: string;
  quantity: number;
  amount: number;
  status: ListingOrderStatus;
  date: string;
  creator: string;
  summary?: {
    items: { name: string; color: string; quantity: number; amount: number; media?: ListingMedia }[];
    shipping: number;
    deliveryFee: number;
    total: number;
    recipient: string;
    address: string;
    phone: string;
    email: string;
  };
};
