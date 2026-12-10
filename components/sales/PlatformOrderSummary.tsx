"use client";

import { DashboardOrder } from "@/types/orders";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { DesignIcon } from "./DesignIcon";
import { OrderSummaryContent } from "./OrderSummaryContent";

export function PlatformOrderSummary({ order, onClose, onUpdated }: { order: DashboardOrder | null; onClose: () => void; onUpdated?: () => void }) {
  return <Sheet open={!!order} onOpenChange={open => { if (!open) onClose(); }}><SheetContent overlayClassName="bg-black/25" closeIcon={<DesignIcon namespace="orders" name="close" size={20} />} closeButtonClassName="right-6 top-6 flex h-8 w-8 items-center justify-center rounded-full border border-[#F1F1F1] bg-white" className="INT400 flex w-full flex-col gap-0 overflow-hidden border-0 bg-white p-0 text-[14px] leading-6 text-[#111810] sm:max-w-[430px]"><SheetHeader className="h-20 shrink-0 justify-center space-y-0 p-6 text-left"><SheetTitle className="text-[20px] font-medium leading-7">Order summary</SheetTitle><SheetDescription className="sr-only">Purchased items, tracking and fulfillment for {order?.orderId}.</SheetDescription></SheetHeader>{order && <OrderSummaryContent key={order.id} orderId={order.id} onUpdated={onUpdated} sellers={Array.from(new Set(order.items.map(item => item.creator).filter(Boolean)))} />}</SheetContent></Sheet>;
}
