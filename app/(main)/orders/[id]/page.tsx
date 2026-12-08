import Link from "next/link";
import { OrderDetailContent } from "@/components/sales/OrderDetailContent";
import { salesOutlineButton } from "@/components/sales/SalesPrimitives";

export default function OrderPage({ params }: { params: { id: string } }) {
  return <div className="space-y-6 pb-10"><Link href="/orders" className={salesOutlineButton}>Back to orders</Link><OrderDetailContent orderId={params.id} /></div>;
}
