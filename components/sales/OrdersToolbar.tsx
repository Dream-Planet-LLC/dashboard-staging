"use client";

import { DesignIcon } from "./DesignIcon";
import { SalesSelect } from "./SalesSelect";
import { OrderStatistics, orderStatuses } from "@/types/orders";
import { orderStatusLabels } from "./OrderStatusBadge";
import { ReactNode } from "react";

export function OrdersToolbar({ search, onSearch, status, onStatus, category, onCategory, categories, sourceControl, showCategory = true, statistics }: {
  search: string;
  onSearch: (value: string) => void;
  status: string;
  onStatus: (value: string) => void;
  category: string;
  onCategory: (value: string) => void;
  categories: { value: string; label: string }[];
  sourceControl?: ReactNode;
  showCategory?: boolean;
  statistics?: OrderStatistics;
}) {
  return <div className="flex flex-wrap items-center justify-between gap-4">
    <div className="relative w-full sm:w-[240px]">
      <DesignIcon namespace="orders" name="search" size={20} className="pointer-events-none absolute left-2 top-1.5" />
      <input aria-label="Search orders" maxLength={200} value={search} onChange={event => onSearch(event.target.value)} placeholder="Search..." className="h-8 w-full rounded border border-[#F1F1F1] bg-[#F7F7F7] pl-9 pr-2 text-[14px] leading-6 text-[#373737] outline-none placeholder:text-[#5B5B5B] focus:border-[#F75803]" />
    </div>
    <div className="flex flex-wrap items-center gap-4">
      {sourceControl}
      <SalesSelect value={status} onChange={onStatus} label="Filter orders by status" className="min-w-[100px]" iconNamespace="orders" options={[
        { value: "all", label: "All statuses" },
        ...orderStatuses.map(value => {
          const count = statistics?.[`total_${value}_orders`];
          return { value, label: `${orderStatusLabels[value]}${typeof count === "number" && Number.isFinite(count) && count >= 0 ? ` (${count.toLocaleString()})` : ""}` };
        }),
      ]} />
      {showCategory && <SalesSelect value={category} onChange={onCategory} label="Filter orders by category" className="w-[130px]" iconNamespace="orders" options={[
        { value: "all", label: "All Categories" }, ...categories,
      ]} />}
    </div>
  </div>;
}
