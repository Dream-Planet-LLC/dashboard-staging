"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { allCategoryListings, catalogApi, catalogErrorMessage } from "@/lib/catalogApi";
import { Category, CategoryDraft } from "@/types/categories";
import { useListings } from "./ListingsProvider";

type CategoriesContextValue = {
  revision: number;
  saveCategory: (draft: CategoryDraft, id?: string) => Promise<Category>;
  archiveCategory: (category: Category) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  syncProducts: (id: string, productIds: string[]) => Promise<void>;
  removeProduct: (id: string, productId: string) => Promise<void>;
};
const CategoriesContext = createContext<CategoriesContextValue | null>(null);
export function CategoriesProvider({ children }: { children: React.ReactNode }) {
  const { refresh: refreshListings } = useListings();
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => { setRevision(value => value + 1); refreshListings(); }, [refreshListings]);
  const saveCategory = async (draft: CategoryDraft, id?: string) => { const saved = await catalogApi.saveCategory(draft, id); refresh(); return saved; };
  const archiveCategory = async (category: Category) => { await catalogApi.categoryStatus(category.id, category.status === "PUBLISHED" ? "ARCHIVED" : "PUBLISHED"); refresh(); };
  const deleteCategory = async (id: string) => { await catalogApi.deleteCategory(id); refresh(); };
  const removeProduct = async (id: string, productId: string) => {
    const listing = await catalogApi.listing(productId);
    await catalogApi.assignCategories(productId, (listing.categories ?? []).filter(item => item.id !== id).map(item => item.id));
    refresh();
  };
  const syncProducts = async (id: string, productIds: string[]) => {
    const current = await allCategoryListings(id);
    const before = new Set(current.map(item => item.id));
    const after = new Set(productIds);
    const changed = Array.from(new Set([...Array.from(before), ...Array.from(after)])).filter(item => before.has(item) !== after.has(item));
    let completed = 0;
    try {
      for (const productId of changed) {
        // Read current assignments before replacing the array, preserving other categories.
        const listing = await catalogApi.listing(productId);
        const categories = (listing.categories ?? []).filter(item => item.id !== id).map(item => item.id);
        if (after.has(productId)) categories.push(id);
        await catalogApi.assignCategories(productId, categories);
        completed++;
      }
    } catch (error) {
      throw new Error(`${completed ? `${completed} listing assignments were saved. ` : ""}${catalogErrorMessage(error)} Your selection is retained; retry to finish saving.`);
    } finally { refresh(); }
  };
  return <CategoriesContext.Provider value={{ revision, saveCategory, archiveCategory, deleteCategory, syncProducts, removeProduct }}>{children}</CategoriesContext.Provider>;
}
export function useCategories() { const context = useContext(CategoriesContext); if (!context) throw new Error("useCategories must be used inside CategoriesProvider"); return context; }
