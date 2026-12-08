import { ListingOrderStatus } from "./listings";

export type PlatformOrder = {
  key: string;
  name: string;
  price: number;
  category: string;
  orderId: string;
  status: ListingOrderStatus;
  date: string;
  image?: string;
  booking?: {
    confirmation: string;
    recipient: string;
    address: string;
    courier: string;
    method: string;
    pickup: string;
    reference: string;
  };
};
