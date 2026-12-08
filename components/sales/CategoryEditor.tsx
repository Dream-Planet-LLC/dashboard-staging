"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Category } from "@/types/categories";
import { Listing, ListingMedia } from "@/types/listings";
import { allCategoryListings, catalogApi, catalogErrorMessage, uploadCatalogImage } from "@/lib/catalogApi";
import { useCatalogQuery, useCatalogSearch } from "@/hooks/useCatalogQuery";
import { useCategories } from "./CategoriesProvider";
import { CategoryIcon, CategoryMedia, categoryOutline, categoryPrimary } from "./CategoryPrimitives";
import { CatalogRequestState } from "./CatalogRequestState";
import { listingPrice, SalesPagination } from "./SalesPrimitives";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export function CategoryEditor({ category, pickerOnly = false, onClose, onSaved }: { category?: Category; pickerOnly?: boolean; onClose: () => void; onSaved: () => void }) {
  const { saveCategory, syncProducts } = useCategories();
  const [name, setName] = useState(category?.name || "");
  const [picture, setPicture] = useState<ListingMedia | undefined>(category?.picture);
  const [published, setPublished] = useState(category?.status === "PUBLISHED");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const [products, setProducts] = useState<Record<string, Listing>>({});
  const [step, setStep] = useState<"form" | "picker">(pickerOnly ? "picker" : "form");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const savedId = useRef(category?.id);
  const initialized = useRef(false);
  const productsChanged = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const search = useCatalogSearch(query);
  const assigned = useCatalogQuery("assigned-" + (category?.id || "new"), signal => category ? allCategoryListings(category.id, signal) : Promise.resolve([] as Listing[]));
  const picker = useCatalogQuery(JSON.stringify(["picker", page, search]), signal => catalogApi.listings({ page, perPage: 20, searchString: search }, signal));
  useEffect(() => {
    if (!assigned.data || initialized.current) return;
    initialized.current = true;
    const ids = assigned.data.map(item => item.id);
    setSelectedIds(ids); setPendingIds(ids);
    setProducts(current => ({ ...current, ...Object.fromEntries(assigned.data!.map(item => [item.id, item])) }));
  }, [assigned.data]);
  useEffect(() => {
    if (picker.data) setProducts(current => ({ ...current, ...Object.fromEntries(picker.data!.docs.map(item => [item.id, item])) }));
  }, [picker.data]);
  const selectedProducts = selectedIds.map(id => products[id]).filter(Boolean);
  const disabled = saving || uploading || assigned.loading || !!assigned.error;

  const upload = async (files: FileList | File[]) => {
    setError("");
    if (files.length !== 1) { setError("Choose one category picture."); return; }
    const file = files[0];
    if (!["image/jpeg", "image/png"].includes(file.type)) { setError("Choose a JPEG or PNG picture."); return; }
    if (file.size > 50 * 1024 * 1024) { setError("Choose a picture smaller than 50 MB."); return; }
    setUploading(true);
    try { setPicture(await uploadCatalogImage(file)); } catch (error) { setError(catalogErrorMessage(error)); }
    finally { setUploading(false); if (fileInput.current) fileInput.current.value = ""; }
  };

  const save = async (ids: string[]) => {
    if (disabled) return;
    setError("");
    if (!pickerOnly && !name.trim()) { setError("Enter a category name."); return; }
    if (!pickerOnly && !picture) { setError("Choose a category picture."); return; }
    setSaving(true);
    try {
      if (!pickerOnly) {
        const saved = await saveCategory({ name, picture, productIds: ids, status: published ? "PUBLISHED" : "ARCHIVED" }, savedId.current);
        // Retain the server ID if assignment updates fail, so retry updates this category.
        savedId.current = saved.id;
      }
      if (savedId.current && (pickerOnly || productsChanged.current || !category && ids.length > 0)) await syncProducts(savedId.current, ids);
      onSaved();
    } catch (error) { setError(catalogErrorMessage(error)); } finally { setSaving(false); }
  };
  const submit = (event: FormEvent) => { event.preventDefault(); void save(selectedIds); };
  const openPicker = () => { setPendingIds(selectedIds); setQuery(""); setPage(1); setError(""); setStep("picker"); };
  const donePicker = () => {
    productsChanged.current = true;
    if (pickerOnly) void save(pendingIds);
    else { setSelectedIds(pendingIds); setStep("form"); }
  };

  return <Dialog.Root open onOpenChange={open => { if (!open && !saving && !uploading) onClose(); }}><Dialog.Portal>
    <Dialog.Overlay className="fixed inset-0 z-50 bg-black/25" />
    <Dialog.Content onEscapeKeyDown={event => { if (saving || uploading) event.preventDefault(); }} onPointerDownOutside={event => { if (saving || uploading) event.preventDefault(); }} className="INT400 fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100vh-32px)] w-[calc(100vw-32px)] max-w-[550px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl bg-white text-[14px] leading-5 text-[#111810] shadow-[0_16px_40px_-8px_#585C5F29]">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#E2E4E9] px-5">
        <Dialog.Title className="text-[16px] font-medium">{pickerOnly ? "Edit category listings" : category ? "Edit category" : "New category"}</Dialog.Title>
        <button type="button" disabled={saving || uploading} onClick={onClose} aria-label="Close"><CategoryIcon name="close-circle" size={24} /></button>
        <Dialog.Description className="sr-only">Set the category name, picture, status, and listings.</Dialog.Description>
      </header>
      {step === "form" ? <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 space-y-5 overflow-y-auto p-5">
          <div><label htmlFor="category-name" className="mb-1 block font-medium">Category name *</label><input id="category-name" required value={name} disabled={saving} onChange={event => setName(event.target.value)} placeholder="e.g. Clothing" className="h-10 w-full rounded-[10px] border border-[#E2E4E9] px-3 outline-none focus:border-[#F75803]" /></div>
          <div><p className="mb-2 font-medium">Category picture *</p><input ref={fileInput} type="file" accept="image/jpeg,image/png" aria-label="Upload category picture" className="hidden" onChange={event => { if (event.target.files) void upload(event.target.files); }} />
            {picture && <CategoryMedia media={picture} label={name || "Category picture"} className="mb-3 h-[180px] w-full" />}
            <div onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); if (!uploading && !saving) void upload(event.dataTransfer.files); }} className="rounded-xl border border-dashed border-[#E4E4E4] p-5 text-center">
              <p className="mb-3 text-[#808080]">JPEG or PNG, up to 50 MB. Drop an image here.</p>
              <button type="button" disabled={uploading || saving} onClick={() => fileInput.current?.click()} className={categoryOutline}>{uploading ? "Uploading…" : picture ? "Replace image" : "Browse files"}</button>
            </div>
          </div>
          <div className="flex items-center justify-between"><label htmlFor="category-published" className="font-medium">Published</label><Switch id="category-published" disabled={saving} checked={published} onCheckedChange={setPublished} className="data-[state=checked]:bg-[#F75803]" /></div>
          <div><div className="mb-3 flex items-center justify-between"><h2 className="font-medium">Listings ({selectedIds.length})</h2><button type="button" disabled={disabled} onClick={openPicker} className="text-[#F75803]">Add listings</button></div>
            <CatalogRequestState loading={!!category && assigned.loading} error={assigned.error} retry={assigned.reload} skeleton={!assigned.data ? "listing-rows" : undefined} compact={!!assigned.data} loadingLabel="Loading assigned listings…" />
            {selectedProducts.map(product => <div key={product.id} className="flex items-center justify-between gap-3 border-b border-[#F1F1F1] py-3">
              <div className="flex min-w-0 items-center gap-3"><CategoryMedia media={product.media[0]} label={product.name || "Untitled listing"} className="h-10 w-10 shrink-0" /><div className="min-w-0"><p className="truncate">{product.name || "Untitled listing"}</p><p className="text-[12px] leading-4 text-[#808080]">{listingPrice(product)}</p></div></div>
              <button type="button" disabled={saving} aria-label={"Remove " + (product.name || "Untitled listing") + " from category"} onClick={() => { productsChanged.current = true; setSelectedIds(ids => ids.filter(id => id !== product.id)); }}><CategoryIcon name="x-gray" size={20} /></button>
            </div>)}
            {!assigned.loading && !selectedIds.length && <p className="rounded-lg bg-[#F1F1F1] p-4 text-center text-[#808080]">No listing added</p>}
          </div>
          <CatalogRequestState error={error} />
        </div>
        <footer className="flex h-[72px] shrink-0 gap-3 border-t border-[#E2E4E9] px-5 py-4"><button type="button" disabled={saving || uploading} onClick={onClose} className={cn(categoryOutline, "h-10 flex-1")}>Cancel</button><button type="submit" disabled={disabled} className={cn(categoryPrimary, "h-10 flex-1")}>{saving ? "Saving…" : savedId.current ? "Save changes" : "Create category"}</button></footer>
      </form> : <>
        <div className="min-h-0 overflow-y-auto p-5">
          <input aria-label="Search listings to add" placeholder="Search listings..." value={query} disabled={saving} onChange={event => { setQuery(event.target.value); setPage(1); }} className="mb-3 h-11 w-full rounded-[10px] border border-[#E4E4E4] px-3 outline-none focus:border-[#F75803]" />
          <CatalogRequestState loading={assigned.loading || picker.loading} error={assigned.error || picker.error} retry={() => { assigned.reload(); picker.reload(); }} skeleton={!picker.data ? "picker" : undefined} compact={!!picker.data} loadingLabel="Loading listings…" />
          <CatalogRequestState error={error} />
          {(picker.data?.docs ?? []).map(product => <button key={product.id} type="button" disabled={disabled} role="checkbox" aria-checked={pendingIds.includes(product.id)} aria-label={"Select " + (product.name || "Untitled listing")} onClick={() => setPendingIds(ids => ids.includes(product.id) ? ids.filter(id => id !== product.id) : [...ids, product.id])} className={cn("mb-2 flex h-[66px] w-full items-center justify-between gap-3 rounded-xl border border-[#E4E4E4] p-3 text-left", pendingIds.includes(product.id) ? "bg-[#FFEEE6]" : "bg-white")}>
            <span className="flex min-w-0 items-center gap-3"><CategoryIcon name={pendingIds.includes(product.id) ? "checked" : "unchecked"} size={20} /><CategoryMedia media={product.media[0]} label={product.name || "Untitled listing"} className="h-10 w-10 shrink-0" /><span className="truncate">{product.name || "Untitled listing"}</span></span><span className="shrink-0">{listingPrice(product)}</span>
          </button>)}
          {!picker.loading && !picker.error && !picker.data?.docs.length && <p className="py-8 text-center text-[#808080]">No listings found.</p>}
          {picker.data && <SalesPagination page={page} pageSize={20} total={picker.data.totalDocs} onChange={setPage} />}
        </div>
        <footer className="flex h-[72px] shrink-0 items-center justify-between gap-3 border-t border-[#E2E4E9] px-5"><span className="text-[#808080]">{pendingIds.length} Selected</span><div className="flex gap-3"><button type="button" disabled={saving} onClick={() => pickerOnly ? onClose() : setStep("form")} className={cn(categoryOutline, "h-10")}>Cancel</button><button type="button" disabled={disabled} onClick={donePicker} className={cn(categoryPrimary, "h-10")}>{saving ? "Saving…" : "Done"}</button></div></footer>
      </>}
    </Dialog.Content>
  </Dialog.Portal></Dialog.Root>;
}
