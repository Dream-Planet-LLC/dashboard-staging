"use client";

import { useState } from "react";
import { DashboardOrder } from "@/types/orders";
import { OrdersViewProps } from "@/hooks/useOrdersDashboard";
import { orderDate, orderMoney } from "@/lib/ordersApi";
import { cn } from "@/lib/utils";
import { DesignIcon } from "./DesignIcon";
import { OrdersToolbar } from "./OrdersToolbar";
import { OrderStatusBadge } from "./OrderStatusBadge";
import { CatalogRequestState } from "./CatalogRequestState";
import { OrdersPagination } from "./OrdersPagination";
import { PlatformOrderSummary } from "./PlatformOrderSummary";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const columns = "grid grid-cols-[minmax(260px,300px)_minmax(125px,1fr)_minmax(125px,1fr)_minmax(125px,1fr)_minmax(166px,1fr)_minmax(125px,1fr)_24px]";

export default function PlatformOrders({ filters, onFilter, categories, data, loading, error, reload, onPage, statistics }: OrdersViewProps) {
  const [selected, setSelected] = useState<DashboardOrder | null>(null);
  const pageOrders = !loading && !error ? data?.docs ?? [] : [];

  return <div className="space-y-4">
    <section className="rounded border border-[#E4E4E4] bg-white p-4" aria-label="Platform managed order list">
      <OrdersToolbar search={filters.search} onSearch={value => onFilter("search", value)} status={filters.status} onStatus={value => onFilter("status", value)} category={filters.category} onCategory={value => onFilter("category", value)} categories={categories} statistics={statistics} />
      <div className="mt-5 overflow-x-auto" aria-busy={loading}>
        <div role="table" aria-label="Platform managed orders" className="min-w-[1020px]">
          <div role="rowgroup"><div role="row" className={cn(columns, "h-10 items-center rounded-sm bg-[#F7F7F7] font-medium leading-5 tracking-[-0.015em] text-[#808080]")}>
            {["Name", "Price", "Category", "Order ID", "Status"].map(name => <div key={name} role="columnheader" className="px-3">{name}</div>)}
            <div role="columnheader" aria-sort="descending" className="px-3"><span className="flex items-center gap-1">Date<DesignIcon namespace="orders" name="sort" size={16} /></span></div>
            <div role="columnheader" aria-label="Actions" />
          </div></div>
          <div role="rowgroup" className="mt-4 space-y-1">
            {pageOrders.map((order, index) => <div key={order.id} role="row" className={cn(columns, "h-[72px] items-center text-[#5B5B5B]", index < pageOrders.length - 1 && "border-b border-[#F1F1F1]")}>
              <div role="cell" className="px-3"><button type="button" onClick={() => setSelected(order)} className="flex min-w-0 items-center gap-3 text-left text-[#373737]">
                <span className="h-12 w-12 shrink-0 overflow-hidden rounded-sm bg-[#D9D9D9]">{order.items[0]?.image && <img src={order.items[0].image} alt={order.items[0].name} className="h-full w-full object-cover" />}</span>
                <span className="min-w-0 font-medium leading-5 tracking-[-0.015em]"><span className="line-clamp-2">{order.items[0]?.name || order.orderId}</span>{order.items.length > 1 && <span className="text-xs font-normal text-[#808080]">+{order.items.length - 1} more {order.items.length === 2 ? "item" : "items"}</span>}</span>
              </button></div>
              <div role="cell" className="px-3">{orderMoney(order.amount, order.currency)}</div>
              <div role="cell" className="line-clamp-2 px-3">{Array.from(new Set(order.items.flatMap(item => item.categories.map(category => category.name)))).join(", ") || "—"}</div>
              <div role="cell" className="px-3"><button type="button" onClick={() => setSelected(order)}>{order.orderId}</button></div>
              <div role="cell" className="px-3"><OrderStatusBadge status={order.status} /></div>
              <div role="cell" className="px-3">{orderDate(order.date)}</div>
              <div role="cell"><DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild><button type="button" aria-label={`Actions for order ${order.orderId}`} className="flex h-8 w-6 items-center justify-center rounded hover:bg-[#F7F7F7] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F75803]"><DesignIcon namespace="orders" name="more-vertical" size={20} /></button></DropdownMenuTrigger>
                <DropdownMenuContent align="end" sideOffset={8} className="INT400 w-[172px] space-y-2 rounded-[5px] border-[#F1F1F1] bg-white px-2 py-3 text-[#373737]">
                  <DropdownMenuItem onSelect={() => setSelected(order)} className="flex h-9 cursor-pointer items-center gap-3 rounded-lg px-2 text-[14px] leading-5 text-[#373737] focus:bg-[#F7F7F7] focus:text-[#373737]">View order</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu></div>
            </div>)}
          </div>
        </div>
        <CatalogRequestState loading={loading} error={error} retry={reload} loadingLabel="Loading orders…" />
        {!loading && !error && !pageOrders.length && <p className="py-12 text-center text-[#808080]">No orders match your filters.</p>}
      </div>
    </section>
    {data && !loading && !error && <OrdersPagination page={data.page} pageSize={data.limit} total={data.totalDocs} hasPrevious={data.hasPrevPage} hasNext={data.hasNextPage} onChange={onPage} />}
    <PlatformOrderSummary key={selected?.id || "closed"} order={selected} onClose={() => setSelected(null)} onUpdated={reload} />
  </div>;
}
