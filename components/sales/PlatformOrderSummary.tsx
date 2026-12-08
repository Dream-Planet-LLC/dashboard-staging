"use client";

import { DashboardOrder } from "@/types/orders";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { DesignIcon } from "./DesignIcon";
import { OrderDetailContent } from "./OrderDetailContent";

export function PlatformOrderSummary({ order, onClose, onUpdated }: { order: DashboardOrder | null; onClose: () => void; onUpdated?: () => void }) {
  return <Sheet open={!!order} onOpenChange={open => { if (!open) onClose(); }}><SheetContent overlayClassName="bg-black/25" closeIcon={<DesignIcon namespace="orders" name="close" size={20} />} closeButtonClassName="right-6 top-6 flex h-8 w-8 items-center justify-center rounded-full border border-[#F1F1F1] bg-white" className="INT400 flex w-full flex-col gap-0 overflow-hidden border-0 bg-white p-0 text-[14px] leading-6 text-[#111810] sm:max-w-[430px]"><SheetHeader className="h-20 shrink-0 justify-center space-y-0 p-6 text-left"><SheetTitle className="text-[20px] font-medium leading-7">Order summary</SheetTitle><SheetDescription className="sr-only">Purchased items, tracking and fulfillment for {order?.orderId}.</SheetDescription></SheetHeader><div className="min-h-0 flex-1 overflow-y-auto border-t border-[#F1F1F1] p-6">{order && <OrderDetailContent key={order.id} orderId={order.id} onUpdated={onUpdated} />}</div></SheetContent></Sheet>;
}
