"use client";

import { FormEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { DesignIcon } from "./DesignIcon";
import { VariantEditor } from "./VariantEditor";
import { ProductImages } from "./ProductImages";
import { Switch } from "@/components/ui/switch";
import { allCategoryOptions, catalogApi, CatalogError, catalogErrorMessage } from "@/lib/catalogApi";
import { useCatalogQuery } from "@/hooks/useCatalogQuery";
import { CatalogRequestState } from "./CatalogRequestState";
import { Listing, ListingMedia, ListingVariant } from "@/types/listings";
import { useListings } from "./ListingsProvider";
import { salesButton, salesInput, salesOutlineButton, salesPanel, SalesBackLink } from "./SalesPrimitives";
import { cn } from "@/lib/utils";

export default function ListingForm({ listing }: { listing?: Listing }) {
  const { saveListing } = useListings();
  const router = useRouter();
  const [name, setName] = useState(listing?.name || "");
  const [categoryIds, setCategoryIds] = useState<string[]>(listing?.categories?.map(item => item.id) || []);
  const options = useCatalogQuery("listing-category-options", allCategoryOptions);
  const [amount, setAmount] = useState(listing?.basePrice != null ? String(listing.basePrice) : "");
  const [description, setDescription] = useState(listing?.description || "");
  const [colors, setColors] = useState(listing ? Array.from(new Set(listing.variants.map((item) => item.color).filter(Boolean))) : []);
  const [sizes, setSizes] = useState(listing ? Array.from(new Set(listing.variants.map((item) => item.size).filter(Boolean))) : []);
  const [variants, setVariants] = useState<ListingVariant[]>(listing?.variants || []);
  const [media, setMedia] = useState<ListingMedia[]>(listing?.media || []);
  const [published, setPublished] = useState(listing?.status === "ACTIVE" || !listing);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uncertainCreate, setUncertainCreate] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const savedVariantIds = useRef(listing?.variants.map(item => item.id) || []);
  const savedVariants = useRef(listing?.variants || []);
  const requestInFlight = useRef(false);

  const rebuildVariants = (nextColors: string[], nextSizes: string[]) => {
    const next = (nextSizes.length ? nextSizes : [""]).flatMap(size => (nextColors.length ? nextColors : [""]).map(color => variants.find(item => item.color.toLowerCase() === color.toLowerCase() && item.size === size)
      || { id: crypto.randomUUID(), size, color, colorName: color || null, price: Number(amount) || 0, priceOverride: null, stock: 0, reserved: 0 }));
    if (variants.some(item => item.reserved > 0 && !next.some(variant => variant.id === item.id))) { setError("A variant with reserved stock cannot be removed."); return; }
    setColors(nextColors); setSizes(nextSizes); setVariants(next);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (requestInFlight.current || uploading || uncertainCreate) return;
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const draft = button?.value === "draft";
    const publishing = !draft && published;
    setError(""); setFieldErrors({});
    if (publishing && !name.trim()) { setError("Enter a product name before publishing."); return; }
    if (publishing && !description.trim()) { setError("Enter a description before publishing."); return; }
    if (publishing && !categoryIds.length) { setError("Select at least one category before publishing."); return; }
    if (amount !== "" && (!Number.isFinite(Number(amount)) || Number(amount) < 0 || Number(amount) > 9999999999.99 || !/^\d+(\.\d{1,2})?$/.test(amount))) { setError("Enter a price with up to two decimal places."); return; }
    if (publishing && amount === "") { setError("Enter a base price before publishing."); return; }
    if (publishing && !media.length) { setError("Add a primary product image before publishing."); return; }
    const deletedVariantIds = savedVariantIds.current.filter(id => !variants.some(item => item.id === id));
    const deletingLastVariant = deletedVariantIds.length > 0 && variants.length === 0;
    if (publishing && !variants.length && !deletingLastVariant) { setError("Add at least one variant before publishing."); return; }
    if (variants.some((item) => item.stock < item.reserved)) { setError("A variant's stock cannot be lower than its reserved units."); return; }
    if (variants.some(item => !Number.isInteger(item.stock) || item.stock < 0 || item.stock > 2147483647 || item.priceOverride != null && (!Number.isFinite(item.priceOverride) || item.priceOverride < 0 || item.priceOverride > 9999999999.99 || Math.abs(item.priceOverride * 100 - Math.round(item.priceOverride * 100)) > 0.0001))) { setError("Check variant stock quantities and prices. Prices allow up to two decimal places."); return; }
    if (savedVariants.current.some(item => deletedVariantIds.includes(item.id) && item.reserved > 0)) { setError("A variant with reserved stock cannot be removed."); return; }
    const combinations = variants.map(item => item.color.toLowerCase() + ":" + item.size.trim().toLowerCase());
    if (new Set(combinations).size !== variants.length) { setError("Each color and size combination must be unique."); return; }
    requestInFlight.current = true; setSaving(true);
    try {
      const saved = await saveListing({ id: listing?.id, name, description, basePrice: amount === "" ? null : Number(amount), categoryIds, media, variants, deletedVariantIds, status: draft ? "DRAFT" : published ? "ACTIVE" : "ARCHIVED" });
      router.push(`/listings/${saved.id}`);
    } catch (error) {
      setError(catalogErrorMessage(error));
      if (error instanceof CatalogError) setFieldErrors(error.fields);
      if (!listing && error instanceof CatalogError && (error.status === undefined || error.status >= 500)) setUncertainCreate(true);
      requestInFlight.current = false; setSaving(false);
    }
  };
  const reloadInventory = async () => {
    if (!listing || requestInFlight.current) return;
    requestInFlight.current = true; setSaving(true);
    try {
      const latest = await catalogApi.inventory(listing.id);
      setVariants(latest); savedVariantIds.current = latest.map(item => item.id); savedVariants.current = latest;
      setColors(Array.from(new Set(latest.map(item => item.color).filter(Boolean))));
      setSizes(Array.from(new Set(latest.map(item => item.size).filter(Boolean))));
      setError(""); setFieldErrors({});
    } catch (error) { setError(catalogErrorMessage(error)); }
    finally { requestInFlight.current = false; setSaving(false); }
  };

  return (
    <form onSubmit={submit} className="INT400 pb-24 text-[14px] leading-5 text-[#111810]">
      <header className="mb-6"><SalesBackLink /><h1 className="text-[24px] font-medium leading-8 tracking-[-0.015em]">{listing ? "Edit listing" : "Create new listing"}</h1></header>
      <fieldset disabled={saving || uploading}>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,760fr)_minmax(0,320fr)]">
        <div className="min-w-0 space-y-6">
          <section className={salesPanel} aria-labelledby="basic-information">
            <h2 id="basic-information" className="mb-5 font-medium text-black">Basic information</h2>
            <div className="space-y-5">
              <div><label htmlFor="product-name" className="mb-1 block font-medium text-[#0A0D14]">Product name</label><input id="product-name" autoComplete="off" aria-invalid={!!fieldErrors.name} value={name} onChange={(event) => setName(event.target.value)} className={salesInput} placeholder="e.g. Oversized T-shirt" /></div>
              <div><p className="mb-2 font-medium text-[#0A0D14]">Categories</p><CatalogRequestState loading={options.loading} error={options.error} retry={options.reload} compact loadingLabel="Loading categories…" /><div className="flex flex-wrap gap-3">{Array.from(new Map([...(options.data || []), ...(listing?.categories || [])].map(item => [item.id, item])).values()).map(item => <label key={item.id} className="flex items-center gap-2"><input type="checkbox" checked={categoryIds.includes(item.id)} onChange={event => setCategoryIds(ids => event.target.checked ? [...ids, item.id] : ids.filter(id => id !== item.id))} />{item.name}{item.status === "ARCHIVED" && <span className="text-xs text-[#808080]">(Archived)</span>}</label>)}</div></div>
              <div><label htmlFor="product-amount" className="mb-1 block font-medium text-[#0A0D14]">Amount</label><div className="relative"><span className="absolute left-3 top-3 text-[#808080]">$</span><input id="product-amount" type="number" min="0" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} className={cn(salesInput, "h-11 pl-7")} placeholder="0.00" aria-describedby="amount-hint" /></div><p id="amount-hint" className="mt-1 flex h-7 items-center gap-1 leading-6 text-[#808080]"><DesignIcon name="info" size={16} className="shrink-0" />This will serve as the base price but can be altered later</p></div>
              <div><label htmlFor="product-description" className="mb-1 block font-medium text-[#0A0D14]">Description</label><textarea id="product-description" aria-invalid={!!fieldErrors.description} value={description} onChange={(event) => setDescription(event.target.value)} className={cn(salesInput, "block h-[140px] resize-y rounded-xl py-3")} placeholder="Tell your customers about this product..." /></div>
            </div>
          </section>
          <VariantEditor colors={colors} sizes={sizes} variants={variants} basePrice={Number(amount) || 0} onOptionsChange={rebuildVariants} onChange={setVariants} />
        </div>
        <div className="space-y-6">
          <ProductImages media={media} onChange={setMedia} onError={setError} uploading={uploading} onUploadingChange={setUploading} />
          {listing && <section className={salesPanel}><div className="flex items-center justify-between gap-3"><label htmlFor="published-status" className="font-medium">Published</label><Switch id="published-status" checked={published} onCheckedChange={setPublished} className="data-[state=checked]:bg-[#F75803]" /></div><p className="mt-1 text-[12px] leading-4 text-[#808080]">Your product will be visible in the store once published.</p></section>}
        </div>
      </div>
      </fieldset>
      {error && <p role="alert" className="mt-4 rounded-lg bg-[#FFF1F0] p-3 text-[#C83532]">{error}</p>}
      {uncertainCreate && <div role="alert" className="mt-3 space-y-2 text-[#C83532]"><p>The save could not be confirmed. Check Listings for the saved draft before trying again.</p><Link href="/listings" target="_blank" rel="noopener noreferrer" className={salesOutlineButton}>Check Listings</Link><button type="button" className={cn(salesOutlineButton, "ml-2")} onClick={() => setUncertainCreate(false)}>I checked; allow retry</button></div>}
      {Object.entries(fieldErrors).length > 0 && <ul className="mt-2 text-[#C83532]">{Object.entries(fieldErrors).map(([path, message]) => <li key={path}>{message}</li>)}</ul>}
      {listing && <button type="button" disabled={saving} onClick={() => void reloadInventory()} className={cn(salesOutlineButton, "mt-4")}>Reload inventory from server</button>}
      <footer className="fixed inset-x-0 bottom-0 z-20 flex h-20 items-center justify-end gap-3 border-t border-[#E4E4E4] bg-white px-4 shadow-[0_-1px_2px_#122B690A] md:left-[264px] md:px-8"><button type="submit" value="draft" disabled={uploading || saving || uncertainCreate} className={salesOutlineButton}>Save as draft</button><button type="submit" value="publish" disabled={uploading || saving || uncertainCreate} className={salesButton}>{saving ? "Saving…" : listing ? "Save changes" : "Publish product"}</button></footer>
    </form>
  );
}
