"use client";

import { useEffect, useState } from "react";
import { allCategoryOptions } from "@/lib/catalogApi";
import { getOrders } from "@/lib/ordersApi";
import { OrderFilters, OrderSource, OrdersPageData, OrderStatistics, ThirdPartySource } from "@/types/orders";
import { useCatalogQuery } from "./useCatalogQuery";

export interface OrdersViewProps {
  filters: OrderFilters;
  onFilter: (field: "search" | "status" | "category", value: string) => void;
  onPage: (page: number) => void;
  categories: { value: string; label: string }[];
  data?: OrdersPageData;
  loading: boolean;
  error: string;
  reload: () => void;
  statistics?: OrderStatistics;
}
const initialFilters = (): OrderFilters => ({ search: "", status: "all", category: "all", page: 1 });

export function useOrdersDashboard() {
  const [tab, setTab] = useState("platform");
  const [thirdPartySource, setThirdPartySource] = useState<ThirdPartySource>("creator");
  const [filtersBySource, setFiltersBySource] = useState<Record<OrderSource, OrderFilters>>({ dreamplanet: initialFilters(), creator: initialFilters(), printful: initialFilters(), digital: initialFilters() });
  const source: OrderSource = tab === "platform" ? "dreamplanet" : thirdPartySource;
  const filters = filtersBySource[source];
  const [debounced, setDebounced] = useState({ source, search: filters.search.trim() });
  useEffect(() => {
    const timer = setTimeout(() => setDebounced({ source, search: filters.search.trim() }), 300);
    return () => clearTimeout(timer);
  }, [source, filters.search]);
  const search = debounced.source === source ? debounced.search : filters.search.trim();
  const queryFilters = { ...filters, search };
  const key = JSON.stringify([source, queryFilters]);
  const query = useCatalogQuery(key, signal => getOrders(source, queryFilters, signal));
  const categoryQuery = useCatalogQuery("order-category-options", allCategoryOptions);
  const [statisticsBySource, setStatisticsBySource] = useState<Partial<Record<OrderSource, OrderStatistics>>>({});
  const [historicalCategories, setHistoricalCategories] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!query.data) return;
    setStatisticsBySource(previous => ({ ...previous, [source]: query.data!.statistics }));
    setHistoricalCategories(previous => {
      const next = { ...previous };
      query.data!.docs.forEach(order => order.items.forEach(item => item.categories.forEach(category => { next[String(category.id)] = category.name; })));
      return next;
    });
  }, [query.data, source]);
  const categories = { ...historicalCategories };
  categoryQuery.data?.forEach(category => { categories[category.id] = category.name; });
  const onFilter: OrdersViewProps["onFilter"] = (field, value) => setFiltersBySource(previous => ({ ...previous, [source]: { ...previous[source], [field]: value, page: 1 } }));
  const onPage = (page: number) => setFiltersBySource(previous => ({ ...previous, [source]: { ...previous[source], page } }));
  // Concurrent deletions can leave the requested page beyond the backend's last page.
  useEffect(() => {
    if (query.data && query.data.page > Math.max(1, query.data.totalPages)) {
      setFiltersBySource(previous => ({ ...previous, [source]: { ...previous[source], page: Math.max(1, query.data!.totalPages) } }));
    }
  }, [query.data, source]);
  const onSource = (value: string) => {
    if (value !== "creator" && value !== "printful" && value !== "digital") return;
    setThirdPartySource(value);
    setFiltersBySource(previous => ({ ...previous, [value]: { ...previous[value], page: 1 } }));
  };
  const view: OrdersViewProps = { filters, onFilter, onPage, categories: Object.entries(categories).map(([value, label]) => ({ value, label })), ...query, statistics: query.data?.statistics ?? statisticsBySource[source] };
  return { tab, setTab, source, thirdPartySource, onSource, statistics: query.data?.statistics ?? statisticsBySource[source], platformTotal: statisticsBySource.dreamplanet?.total_orders, view, categoryQuery };
}
