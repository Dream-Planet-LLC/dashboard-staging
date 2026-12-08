"use client";

import { FormEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { DesignIcon } from "./DesignIcon";
import { VariantEditor } from "./VariantEditor";
import { ProductImages } from "./ProductImages";
import { Switch } from "@/components/ui/switch";
import { allCategoryOptions, catalogApi, CatalogError, CatalogRequestDiagnostic, catalogErrorMessage } from "@/lib/catalogApi";
import { useCatalogQuery } from "@/hooks/useCatalogQuery";
import { CatalogRequestState } from "./CatalogRequestState";
import { Listing, ListingMedia, ListingVariant, ListingPickupAddress as PickupAddress } from "@/types/listings";
import { useListings } from "./ListingsProvider";
import { salesButton, salesInput, salesOutlineButton, salesPanel, SalesBackLink } from "./SalesPrimitives";
import { cn } from "@/lib/utils";
import { PageTitle } from "@/components/PageHeading";
import { ListingCategorySelect } from "./ListingCategorySelect";
import { ListingPickupAddress } from "./ListingPickupAddress";
import { ListingPackaging } from "./ListingPackaging";
import { ListingPackageSummary } from "./ListingPackageSummary";
import { shippingPackagesApi } from "@/lib/shippingPackagesApi";
import { isFulfillablePackage } from "@/lib/packagingPresets";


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
  const [step, setStep] = useState<"details" | "packaging">("details");
  const [pickupAddressText, setPickupAddressText] = useState(() => listing?.pickupAddress?.formatted_address || [listing?.pickupAddress?.address1, listing?.pickupAddress?.city || listing?.pickupAddress?.city_name, listing?.pickupAddress?.country_code].filter(Boolean).join(", "));
  const [pickupAddress, setPickupAddress] = useState<PickupAddress | null>(listing?.pickupAddress || null);
  const [pickupChanged, setPickupChanged] = useState(false);
  const [packageTarget, setPackageTarget] = useState("all");
  const [minDays, setMinDays] = useState(listing?.productionMinDays != null ? String(listing.productionMinDays) : "");
  const [maxDays, setMaxDays] = useState(listing?.productionMaxDays != null ? String(listing.productionMaxDays) : "");
  const [packageChoice, setPackageChoice] = useState<number | null>(() => {
    const ids = new Set(listing?.variants.map(item => item.packageId).filter((id): id is number => id != null));
    return ids.size === 1 && listing?.variants.every(item => item.packageId != null) ? Array.from(ids)[0] : null;
  });
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uncertainCreate, setUncertainCreate] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [diagnostic, setDiagnostic] = useState<CatalogRequestDiagnostic>();
  const [copyStatus, setCopyStatus] = useState("");
  const [showDiagnostic, setShowDiagnostic] = useState(false);
  const savedVariantIds = useRef(listing?.variants.map(item => item.id) || []);
  const savedVariants = useRef(listing?.variants || []);
  const requestInFlight = useRef(false);

  const rebuildVariants = (nextColors: string[], nextSizes: string[]) => {
    setColors(nextColors); setSizes(nextSizes);
  };
  const changeVariants = (next: ListingVariant[]) => setVariants(next.map(item => item.packageId === undefined && packageChoice != null ? { ...item, packageId: packageChoice } : item));
  const choosePackage = (id: number) => { if (packageTarget === "all") setPackageChoice(id); else setPackageChoice(null); setVariants(current => current.map(item => packageTarget === "all" || item.id === packageTarget ? { ...item, packageId: id } : item)); setError(""); };
  const validateDetails = (publishing: boolean) => {
    const fail = (message: string) => { setError(message); return false; };
    if (publishing && !name.trim()) return fail("Enter a product name before publishing.");
    if (publishing && !description.trim()) return fail("Enter a description before publishing.");
    if (publishing && !categoryIds.length) return fail("Select at least one category before publishing.");
    if (amount !== "" && (!Number.isFinite(Number(amount)) || Number(amount) < 0 || Number(amount) > 9999999999.99 || !/^\d+(\.\d{1,2})?$/.test(amount))) return fail("Enter a price with up to two decimal places.");
    if (publishing && amount === "") return fail("Enter a base price before publishing.");
    if (publishing && !media.length) return fail("Add a primary product image before publishing.");
    if (publishing && !variants.length && !savedVariantIds.current.length) return fail("Add at least one variant before publishing.");
    if (publishing && variants.length > 0 && !pickupAddressText.trim()) return fail("Enter a pickup address before continuing.");
    if (pickupAddressText.trim() && !pickupAddress) return fail("Choose a Google address suggestion to save the pickup address and its coordinates.");
    if (pickupAddress && !pickupAddress.contact_name.trim()) return fail("Enter the pickup contact name.");
    if (publishing && variants.length > 0 && (minDays === "" || maxDays === "")) return fail("Enter the minimum and maximum processing days.");
    if ((minDays === "") !== (maxDays === "") || [minDays, maxDays].some(value => value !== "" && (!/^\d+$/.test(value) || Number(value) > 365)) || Number(maxDays) < Number(minDays)) return fail("Processing days must be whole numbers from 0 to 365, with maximum days at least minimum days.");
    if (variants.some(item => item.stock < item.reserved)) return fail("A variant's stock cannot be lower than its reserved units.");
    if (variants.some(item => !Number.isInteger(item.stock) || item.stock < 0 || item.stock > 2147483647 || item.priceOverride != null && (!Number.isFinite(item.priceOverride) || item.priceOverride < 0 || item.priceOverride > 9999999999.99 || Math.abs(item.priceOverride * 100 - Math.round(item.priceOverride * 100)) > 0.0001))) return fail("Check variant stock quantities and prices. Prices allow up to two decimal places.");
    if (savedVariants.current.some(item => !variants.some(next => next.id === item.id) && item.reserved > 0)) return fail("A variant with reserved stock cannot be removed.");
    const combinations = variants.map(item => item.color.toLowerCase() + ":" + item.size.trim().toLowerCase());
    if (new Set(combinations).size !== variants.length) return fail("Each color and size combination must be unique.");
    return true;
  };
  const continueToPackaging = () => {
    if (uploading || saving || uncertainCreate) return;
    setError(""); setFieldErrors({});
    if (validateDetails(published)) setStep("packaging");
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (requestInFlight.current || uploading || uncertainCreate) return;
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const draft = button?.value === "draft";
    const publishing = !draft && published;
    setError(""); setFieldErrors({}); setDiagnostic(undefined); setCopyStatus(""); setShowDiagnostic(false);
    if (!validateDetails(publishing)) return;
    const deletedVariantIds = savedVariantIds.current.filter(id => !variants.some(item => item.id === id));
    const deletingLastVariant = deletedVariantIds.length > 0 && variants.length === 0;
    if (!draft && !listing && step === "details") { setStep("packaging"); return; }
    if (publishing && !deletingLastVariant && variants.some(item => !item.packageId)) { setStep("packaging"); setError("Choose packaging for the product before publishing."); return; }
    requestInFlight.current = true; setSaving(true);
    let listingWriteStarted = false;
    try {
      if (publishing && !deletingLastVariant) {
        const packages = await shippingPackagesApi.all();
        const valid = new Set(packages.filter(isFulfillablePackage).map(item => item.id));
        if (variants.some(item => !item.packageId || !valid.has(item.packageId))) throw new CatalogError("Choose a configured Terminal Africa package with valid dimensions and weight for each variant.", 400);
      }
      listingWriteStarted = true;
      const saved = await saveListing({ id: listing?.id, name, description, basePrice: amount === "" ? null : Number(amount), categoryIds, media, variants, deletedVariantIds, status: draft ? "DRAFT" : published ? "ACTIVE" : listing?.status === "DRAFT" ? "DRAFT" : "ARCHIVED", ...(pickupChanged || !listing ? { pickupAddress } : {}), productionMinDays: minDays === "" ? null : Number(minDays), productionMaxDays: maxDays === "" ? null : Number(maxDays) });
      router.push(`/listings/${saved.id}`);
    } catch (error) {
      setError(catalogErrorMessage(error));
      if (error instanceof CatalogError) { setFieldErrors(error.fields); setDiagnostic(error.diagnostic); }
      if (listingWriteStarted && !listing && error instanceof CatalogError && (error.status === undefined || error.status >= 500)) setUncertainCreate(true);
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
  const copyErrorDetails = async () => {
    if (!diagnostic) return;
    try { await navigator.clipboard.writeText(JSON.stringify(diagnostic, null, 2)); setCopyStatus("Error details copied."); }
    catch { setShowDiagnostic(true); setCopyStatus("Select and copy the details below."); }
  };

  return (
    <form onSubmit={submit} className="INT400 pb-32 text-[14px] leading-5 text-[#111810]">
      <header className="mb-6"><SalesBackLink /><PageTitle>{step === "packaging" ? "Select packaging" : listing ? "Editing listing" : "Create new listing"}</PageTitle></header>
      <fieldset disabled={saving || uploading}>
      {step === "details" ? <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,760fr)_minmax(0,320fr)]">
        <div className="min-w-0 space-y-6">
          <section className={salesPanel} aria-labelledby="basic-information">
            <h2 id="basic-information" className="mb-5 font-medium text-black">Basic information</h2>
            <div className="space-y-5">
              <div><label htmlFor="product-name" className="mb-1 block font-medium text-[#0A0D14]">Product name* <span className="text-[#375DFB]">*</span></label><input id="product-name" autoComplete="off" aria-invalid={!!fieldErrors.name} value={name} onChange={(event) => setName(event.target.value)} className={salesInput} placeholder="e.g. Oversized T-shirt" /></div>
              <div><p className="mb-1 font-medium text-[#0A0D14]">Category*</p><ListingCategorySelect categories={Array.from(new Map([...(options.data || []), ...(listing?.categories || [])].map(item => [item.id, item])).values())} value={categoryIds} onChange={setCategoryIds} disabled={saving || uploading} /><CatalogRequestState loading={options.loading} error={options.error} retry={options.reload} compact loadingLabel="Loading categories…" /></div>
              <div><label htmlFor="product-amount" className="mb-1 block font-medium text-[#0A0D14]">Amount*</label><div className="relative"><span className="absolute left-3 top-3 text-[#808080]">$</span><input id="product-amount" type="number" min="0" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} className={cn(salesInput, "h-11 pl-7")} placeholder="0.00" aria-describedby="amount-hint" /></div><p id="amount-hint" className="mt-1 flex min-h-7 items-start gap-1 leading-6 text-[#808080]"><DesignIcon name="info" size={16} className="mt-1 shrink-0" />This will serve as the base price but can be altered later</p></div>
              <div><label htmlFor="product-description" className="mb-1 block font-medium text-[#0A0D14]">Description</label><div className="relative"><textarea id="product-description" aria-invalid={!!fieldErrors.description} value={description} maxLength={200} onChange={(event) => setDescription(event.target.value)} className={cn(salesInput, "block h-[140px] resize-y rounded-xl pb-7 pt-3")} placeholder="Tell your customers about this product..." /><span className="pointer-events-none absolute bottom-3 right-7 text-[11px] leading-3 text-[#868C98]">{description.length}/200</span></div></div>
              <div><label htmlFor="pickup-address" className="mb-1 block font-medium text-[#0A0D14]">Pick address*</label><ListingPickupAddress value={pickupAddress} text={pickupAddressText} onTextChange={setPickupAddressText} onChange={value => { setPickupAddress(value); setPickupChanged(true); }} disabled={saving || uploading} /></div>
            </div>
          </section>
          <VariantEditor colors={colors} sizes={sizes} variants={variants} basePrice={Number(amount) || 0} onOptionsChange={rebuildVariants} onChange={changeVariants} />
        </div>
        <div className="space-y-6">
          <ProductImages media={media} onChange={setMedia} onError={setError} uploading={uploading} onUploadingChange={setUploading} />
          <section className={cn(salesPanel, "px-4 py-6")}><h2 className="font-medium">Processing duration</h2><p className="mt-1 text-[14px] leading-6 text-[#808080]">This is the estimated time required to process your order.</p><div className="mt-6 space-y-4"><label className="block"><span className="mb-1 block font-medium">Min. days* <span className="text-[#375DFB]">*</span></span><input aria-label="Minimum processing days" type="number" min={0} max={365} step={1} value={minDays} onChange={event => setMinDays(event.target.value)} placeholder="e.g. 2" className={salesInput} /></label><label className="block"><span className="mb-1 block font-medium">Max. days.* <span className="text-[#375DFB]">*</span></span><input aria-label="Maximum processing days" type="number" min={0} max={365} step={1} value={maxDays} onChange={event => setMaxDays(event.target.value)} placeholder="e.g. 5" className={salesInput} /></label></div></section>
          {listing && <ListingPackageSummary variants={variants} disabled={saving || uploading || uncertainCreate} onOpen={() => { setStep("packaging"); setError(""); }} />}
          {listing && <section className={cn(salesPanel, "px-4 py-6")}><div className="flex items-center justify-between gap-3"><label htmlFor="published-status" className="font-medium">Published</label><Switch id="published-status" checked={published} onCheckedChange={setPublished} className="data-[state=checked]:bg-[#F75803]" /></div><p className="mt-1 text-[12px] leading-4 text-[#808080]">Your product will be visible in the store once published.</p></section>}
        </div>
      </div> : <div className="space-y-5"><label className="block max-w-sm"><span className="mb-1 block font-medium">Apply packaging to</span><select aria-label="Apply packaging to" value={packageTarget} onChange={event => setPackageTarget(event.target.value)} className={salesInput}><option value="all">All variants</option>{variants.map(item => <option key={item.id} value={item.id}>{[item.colorName || item.color, item.size || "Default size"].filter(Boolean).join(" · ")}</option>)}</select></label><ListingPackaging value={packageTarget === "all" ? variants.length && variants.every(item => item.packageId === variants[0].packageId) ? variants[0].packageId ?? null : null : variants.find(item => item.id === packageTarget)?.packageId ?? null} onChange={choosePackage} disabled={saving || uploading} /><button type="button" disabled={saving || uploading} onClick={() => { setPackageChoice(null); setVariants(current => current.map(item => packageTarget === "all" || item.id === packageTarget ? { ...item, packageId: null } : item)); }} className={salesOutlineButton}>Clear selected packaging</button></div>}
      </fieldset>
      {error && <p role="alert" className="mt-4 rounded-lg bg-[#FFF1F0] p-3 text-[#C83532]">{error}</p>}
      {error && diagnostic && <div className="mt-3 space-y-2"><p className="break-words text-xs text-[#808080]">{diagnostic.status ? `HTTP ${diagnostic.status}` : "No HTTP response"} · {diagnostic.method} {new URL(diagnostic.url).pathname} · {diagnostic.occurred_at}</p><div className="flex flex-wrap gap-2"><button type="button" className={salesOutlineButton} onClick={() => void copyErrorDetails()}>Copy error details</button><button type="button" className={salesOutlineButton} onClick={() => setShowDiagnostic(!showDiagnostic)}>{showDiagnostic ? "Hide error details" : "View error details"}</button></div>{copyStatus && <p role="status" className="text-xs text-[#808080]">{copyStatus}</p>}{showDiagnostic && <textarea aria-label="Error details" readOnly value={JSON.stringify(diagnostic, null, 2)} onFocus={event => event.target.select()} className={cn(salesInput, "h-60 resize-y font-mono text-xs")} />}</div>}
      {uncertainCreate && <div role="alert" className="mt-3 space-y-2 text-[#C83532]"><p>The save could not be confirmed. Check Listings for the saved draft before trying again.</p><Link href="/listings" target="_blank" rel="noopener noreferrer" className={salesOutlineButton}>Check Listings</Link><button type="button" className={cn(salesOutlineButton, "ml-2")} onClick={() => setUncertainCreate(false)}>I checked; allow retry</button></div>}
      {Object.entries(fieldErrors).length > 0 && <ul className="mt-2 text-[#C83532]">{Object.entries(fieldErrors).map(([path, message]) => <li key={path}>{message}</li>)}</ul>}
      {listing && step === "details" && <button type="button" disabled={saving} onClick={() => void reloadInventory()} className={cn(salesOutlineButton, "mt-4")}>Reload inventory from server</button>}
      <footer className={cn("fixed inset-x-0 bottom-0 z-20 flex min-h-20 flex-wrap items-center gap-3 border-t border-[#E4E4E4] bg-white px-4 py-3 shadow-[0_-1px_2px_#122B690A] sm:h-20 sm:flex-nowrap sm:py-0 md:left-[226px] md:px-8", step === "details" ? "justify-end" : "justify-between")}><button type="submit" value="draft" disabled={uploading || saving || uncertainCreate} className={cn(salesOutlineButton, "shrink-0 whitespace-nowrap")}>Save as draft</button>{step === "details" ? listing ? <button type="submit" value="publish" disabled={uploading || saving || uncertainCreate} className={salesButton}>{saving ? "Saving…" : "Update"}</button> : <button type="button" disabled={uploading || saving || uncertainCreate} onClick={continueToPackaging} className={salesButton}>Continue</button> : <div className="flex gap-3"><button type="button" disabled={saving} onClick={() => { setStep("details"); setError(""); }} className={cn(salesOutlineButton, "shrink-0 whitespace-nowrap")}>Go back</button><button type="submit" value="publish" disabled={uploading || saving || uncertainCreate} className={cn(salesButton, "whitespace-nowrap")}>{saving ? "Saving…" : listing ? "Update" : "Publish product"}</button></div>}</footer>
    </form>
  );
}
