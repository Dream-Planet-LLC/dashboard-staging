"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { catalogApi, ListingSave } from "@/lib/catalogApi";
import { Listing } from "@/types/listings";

type ListingsContextValue = {
  revision: number;
  refresh: () => void;
  saveListing: (listing: ListingSave) => Promise<Listing>;
  setStatus: (id: string, status: Listing["status"]) => Promise<Listing>;
  deleteListing: (id: string) => Promise<void>;
};
const ListingsContext = createContext<ListingsContextValue | null>(null);
export function ListingsProvider({ children }: { children: React.ReactNode }) {
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  const saveListing = async (listing: ListingSave) => { const saved = await catalogApi.saveListing(listing); refresh(); return saved; };
  const setStatus = async (id: string, status: Listing["status"]) => { const saved = await catalogApi.listingStatus(id, status); refresh(); return saved; };
  const deleteListing = async (id: string) => { await catalogApi.deleteListing(id); refresh(); };
  return <ListingsContext.Provider value={{ revision, refresh, saveListing, setStatus, deleteListing }}>{children}</ListingsContext.Provider>;
}
export function useListings() { const context = useContext(ListingsContext); if (!context) throw new Error("useListings must be used inside ListingsProvider"); return context; }
