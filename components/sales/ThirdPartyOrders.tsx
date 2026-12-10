"use client";

import { OrderSummaryContent } from "./OrderSummaryContent";

import { Fragment, useState, useEffect } from "react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerClose,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import { Cdown, Cright } from "@/svg";
import { DashboardOrder as Order, ThirdPartySource } from "@/types/orders";
import { OrdersViewProps } from "@/hooks/useOrdersDashboard";
import { orderMoney as formatCurrency } from "@/lib/ordersApi";
import { OrdersToolbar } from "./OrdersToolbar";
import { OrdersPagination } from "./OrdersPagination";
import { CatalogRequestState } from "./CatalogRequestState";
import { OrderStatusBadge, orderStatusLabel } from "./OrderStatusBadge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

// ────────────────────────────────────────────────
// Types
// ────────────────────────────────────────────────
const formatDate = (dateValue?: string) => {
  if (!dateValue) return "Unknown";
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return dateValue;
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const ThirdPartyOrders = ({ filters, onFilter, categories, data, loading, error, reload, onPage, source, onSource, statistics }: OrdersViewProps & { source: ThirdPartySource; onSource: (source: string) => void }) => {
  const orders = !loading && !error ? data?.docs ?? [] : [];
  const [expandedOrders, setExpandedOrders] = useState<Set<string>>(new Set());
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  useEffect(() => { setExpandedOrders(new Set()); }, [data]);

  const handleToggleExpand = (orderId: string) => {
    setExpandedOrders((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(orderId)) {
        newSet.delete(orderId);
      } else {
        newSet.add(orderId);
      }
      return newSet;
    });
  };

  const handleViewDetails = (order: Order) => {
    setSelectedOrder(order);
    setDrawerOpen(true);
  };

  const hasFilters = filters.search.trim() !== "" || filters.status !== "all" || filters.category !== "all";

  return (
    <div className="space-y-4">
      <Tabs value={source} onValueChange={onSource}>
        <TabsList aria-label="Third-party fulfillment source" className="flex h-auto w-fit max-w-full flex-wrap justify-start gap-1 rounded-lg bg-[#F7F7F7] p-1">
          {[{ value: "creator", label: "Creator-delivered" }, { value: "printful", label: "Printful-delivered" }, { value: "digital", label: "Digital" }].map(item => <TabsTrigger key={item.value} value={item.value} className={cn("rounded-md px-3 py-2 text-[14px] text-[#808080] data-[state=active]:bg-white data-[state=active]:text-[#F75803] data-[state=active]:shadow-sm")}>{item.label}</TabsTrigger>)}
        </TabsList>
      </Tabs>
      {/* Custom Orders Table */}
      <section aria-label="Third-party order list" className="rounded border border-[#E4E4E4] bg-white p-4">
        <OrdersToolbar search={filters.search} onSearch={value => onFilter("search", value)} status={filters.status} onStatus={value => onFilter("status", value)} category={filters.category} onCategory={value => onFilter("category", value)} categories={categories} showCategory={false} statistics={statistics} />
        <div className="mt-5 overflow-x-auto" aria-busy={loading}>
        <table aria-label="Third-party orders" className="w-full min-w-[800px] border-b border-[#F1F1F1] ">
          <thead className="">
            <tr className="bg-[#F7F7F7]">
              <th className="text-left py-3 px-4 text-[#808080] INT500 text-[14px] leading-[20px] tracking-[-1.5%] font-medium ">
                Order ID
              </th>
              <th className="text-left py-3 px-4 text-[#808080] INT500 text-[14px] leading-[20px] tracking-[-1.5%] font-medium ">
                Amount
              </th>
              <th className="text-left py-3 px-4 text-[#808080] INT500 text-[14px] leading-[20px] tracking-[-1.5%] font-medium ">
                No. of Stores
              </th>
              <th className="text-left py-3 px-4 text-[#808080] INT500 text-[14px] leading-[20px] tracking-[-1.5%] font-medium ">
                Status
              </th>
              <th className="text-left py-3 px-4 text-[#808080] INT500 text-[14px] leading-[20px] tracking-[-1.5%] font-medium ">
                Date
              </th>
              <th className="py-3 px-4"></th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <Fragment key={order.id}>
                {/* Main Order Row */}
                <tr
                  key={order.id}
                  className="border-b border-[#F1F1F1] hover:bg-[#FAFAFA] transition-colors"
                >
                  <td className="py-4 px-4">
                    <div className="flex items-center gap-2">
                      {order.items.length > 0 && (
                        <button
                          type="button"
                          aria-label={`${expandedOrders.has(order.id) ? "Collapse" : "Expand"} ${order.orderId}`}
                          aria-expanded={expandedOrders.has(order.id)}
                          onClick={() => handleToggleExpand(order.id)}
                          className="text-[#5B5B5B] hover:text-[#373737] transition-colors"
                        >
                          {expandedOrders.has(order.id) ? (
                      [Cdown]  
                          ) : (
                    

                                [Cright]
                          )}
                        </button>
                      )}
                      <span className="text-[#373737] INT500 text-[14px] leading-[20px] tracking-[-1.5%] font-medium">
                        {order.orderId}
                      </span>
                    </div>
                  </td>
                  <td className="py-4 px-4">
                    <span className="text-[#373737] INT500 text-[14px] leading-[20px] tracking-[-1.5%] font-medium">
                      {formatCurrency(order.amount, order.currency)}
                    </span>
                  </td>
                  <td className="py-4 px-4">
                    <span className="text-[#5B5B5B] INT400 text-[14px] leading-[20px] tracking-[-1.8%]">
                      {order.numberOfStores}
                    </span>
                  </td>
                  <td className="py-4 px-4">
                    <span className="text-[#5B5B5B] INT400 text-[14px] leading-[20px] tracking-[-1.8%]">
                      {orderStatusLabel(order.status)}
                    </span>
                  </td>
                  <td className="py-4 px-4">
                    <span className="text-[#5B5B5B] INT400 text-[14px] leading-[20px] tracking-[-1.8%]">
                      {formatDate(order.date)}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-right">
                    <button
                      onClick={() => handleViewDetails(order)}
                      className="text-[#F75803] INT500 text-[14px] leading-[20px] tracking-[-1.5%] font-medium hover:underline transition-all"
                    >
                      Details
                    </button>
                  </td>
                </tr>

                {/* Expanded Items Rows */}
                {expandedOrders.has(order.id) &&
                  order.items.map((item) => (
                    <tr
                      key={item.id}
                      className="bg-[#F7F7F7] border-b border-[#E4E4E4]"
                    >
                      <td className="py-3 px-4 pl-12">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded overflow-hidden bg-gray-200 flex-shrink-0 border border-[#E4E4E4]">
                            {item.image ? (
                              <img
                                src={item.image}
                                alt={item.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="h-full w-full flex items-center justify-center text-xs text-gray-500">
                                ?
                              </div>
                            )}
                          </div>
                          <div className="text-[#5B5B5B] INT400 text-[14px] leading-[20px] tracking-[-1.8%]"><p>{item.name}</p>{item.quantity != null && <p className="text-xs text-[#808080]">Qty {item.quantity}</p>}</div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-[#5B5B5B] INT400 text-[14px] leading-[20px] tracking-[-1.8%]">
                      {formatCurrency(item.price, order.currency)}
                        </span>
                        <p className="text-xs text-[#808080]">Line total</p>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-[#5B5B5B] INT400 text-[14px] leading-[20px] tracking-[-1.8%]">
                          {item.creator ? `@${item.creator.replace(/^@/, "")}` : "Seller unavailable"}
                        </span>
                      </td>
                      <td className="py-3 px-4" >
                        <div className="flex items-center justify-between">
                          <div>
                            <OrderStatusBadge status={item.status} variant="third-party" />
                          </div>
                        </div>
                      </td>

                        <td className="py-3 px-4" colSpan={2}>
                        <span className="text-[#A4A4A4] INT400 text-[14px] leading-[20px] tracking-[-1.8%]">
                      {formatDate(item.date || order.date)}
                    </span>
                      </td>

                    </tr>
                  ))}
              </Fragment>
            ))}
          </tbody>
        </table>
        <CatalogRequestState loading={loading} error={error} retry={reload} loadingLabel="Loading orders…" />
        {!loading && !error && !orders.length && <p className="py-12 text-center text-[#808080]">{hasFilters ? "No orders match your filters." : "No orders in this source yet."}</p>}
        </div>
      </section>

      {/* Pagination */}
      {data && !loading && !error && <OrdersPagination page={data.page} pageSize={data.limit} total={data.totalDocs} hasPrevious={data.hasPrevPage} hasNext={data.hasNextPage} onChange={onPage} />}

      {/* Order Details Drawer */}
      <Drawer open={drawerOpen} onOpenChange={setDrawerOpen} direction="right">
        <DrawerContent className="h-full max-w-[450px] w-full ml-auto bg-white text-black md:rounded-tl-lg rounded-tl-none rounded-tr-none rounded-bl-none rounded-br-none [&>div:first-child]:hidden overflow-x-hidden">
          <div className="flex min-h-0 flex-col h-full w-full">
            <DrawerHeader className="shrink-0 px-[24px] py-[32px]">
              <div className="flex items-center justify-between">
                <DrawerTitle className="INT500 font-medium text-[20px] leading-[28px] text-[#111810]">
                  Order Details
                </DrawerTitle>
                <DrawerClose asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Close order details"
                    className="text-[#373737] hover:bg-[#F1F1F1] rounded-full h-[32px] w-[32px] border border-[#F1F1F1]"
                  >
                    <X className="h-5 w-5" />
                  </Button>
                </DrawerClose>
              </div>
            </DrawerHeader>

            <div className="relative flex min-h-0 flex-1 flex-col">
              {selectedOrder && <OrderSummaryContent key={selectedOrder.id} orderId={selectedOrder.id} onUpdated={reload} sellers={Array.from(new Set(selectedOrder.items.map(item => item.creator).filter(Boolean)))} />}
            </div>
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
};

export default ThirdPartyOrders;
