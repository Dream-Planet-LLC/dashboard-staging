"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DesignIcon } from "./DesignIcon";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useListings } from "./ListingsProvider";
import { Listing } from "@/types/listings";
import { MediaPreview, money, salesButton, salesOutlineButton, salesPanel, SalesBackLink, StatusBadge } from "./SalesPrimitives";
import { ListingInventory } from "./ListingInventory";
import { ListingActivity } from "./ListingActivity";
import { CatalogRequestState } from "./CatalogRequestState";
import { catalogApi, catalogErrorMessage } from "@/lib/catalogApi";
import { useCatalogQuery } from "@/hooks/useCatalogQuery";
import { ListingPackageDetails } from "./ListingPackageSummary";
import { addressText } from "@/lib/ordersApi";
import { cn } from "@/lib/utils";
import { PageTitle } from "@/components/PageHeading";


const detailTabs = ["Overview", "Inventory", "Orders", "Activity", "Creator listing"];
const detailTabClass = "h-[41px] rounded-none border-b border-transparent px-0 pb-4 pt-0 text-[16px] font-medium leading-6 tracking-[-0.015em] text-[#A4A4A4] data-[state=active]:border-[#F75803] data-[state=active]:bg-transparent data-[state=active]:text-[#111810] data-[state=active]:shadow-none";
const dateLabel = (value: string) => new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export default function ListingDetail({ listing }: { listing: Listing }) {
  const { deleteListing } = useListings();
  const router = useRouter();
  const [activeImage, setActiveImage] = useState(0);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inventory = useCatalogQuery(`listing-overview-inventory-${listing.id}`, signal => catalogApi.inventory(listing.id, signal));
  const minDays = listing.productionMinDays, maxDays = listing.productionMaxDays;
  const processingDuration = minDays == null || maxDays == null ? "Not set" : minDays === maxDays ? `${minDays} ${minDays === 1 ? "day" : "days"}` : `${minDays} - ${maxDays} days`;
  const remove = async () => {
    if (busy) return;
    setBusy(true); setError("");
    try { await deleteListing(listing.id); router.push("/listings"); }
    catch (error) { setError(catalogErrorMessage(error)); setBusy(false); }
  };

  return <div className="INT400 pb-10 text-[14px] leading-6 text-[#111810]">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><SalesBackLink /><PageTitle>{listing.name || "Untitled listing"}</PageTitle><div className="mt-0.5 flex items-center gap-3 text-[#808080]"><span>{listing.category}</span><span className="h-4 border-l border-[#C8C8C8]" /><StatusBadge status={listing.status} className="rounded-full" /></div></div>
      <div className="flex gap-4"><button className={cn(salesOutlineButton, "text-[#C83532]")} onClick={() => { setError(""); setDeleteOpen(true); }}><DesignIcon name="trash-simple-red" size={20} />Delete</button><Link href={"/listings/" + listing.id + "/edit"} className={salesButton}><DesignIcon name="plus" size={16} />Edit product</Link></div>
    </header>
    <div aria-label="Product statistics" className="my-8 grid grid-cols-2 gap-y-5 sm:grid-cols-3 xl:flex xl:justify-between">
      {[{ label: "Units sold", value: (listing.unitsSold ?? 0).toLocaleString(), icon: "cart" }, { label: "Total revenue", value: money(listing.revenue ?? 0), icon: "money" }, { label: "Total orders", value: "0", icon: "package" }, { label: "Available stock", value: (listing.availableUnits ?? 0).toLocaleString(), icon: "package" }, { label: "Creators listing", value: "0", icon: "package" }].map((metric, index) => <div key={metric.label} className={cn("min-w-0 xl:w-[184px]", index > 0 && "xl:border-l xl:border-[#E4E4E4] xl:pl-3")}><p className={cn("flex flex-wrap items-center gap-1.5", index >= 3 ? "text-[#373737]" : "text-[#5B5B5B]")}>{metric.label}<DesignIcon name={metric.icon} size={16} /></p><p className="mt-1 text-[28px] font-medium leading-8">{metric.value}</p></div>)}
    </div>
    <Tabs defaultValue="Overview">
      <div className="overflow-x-auto"><TabsList className="mb-[23px] flex h-[41px] w-full min-w-[540px] justify-start gap-10 rounded-none border-b border-[#F1F1F1] bg-transparent p-0">{detailTabs.map(tab => <TabsTrigger key={tab} value={tab} className={detailTabClass}>{tab}</TabsTrigger>)}</TabsList></div>
      <TabsContent value="Overview" className="mt-0">
        <div className="grid items-start gap-6 lg:max-w-[1013px] lg:grid-cols-[420fr_569fr]">
          <div className="min-w-0"><MediaPreview media={listing.media[activeImage]} label={listing.name || "Product image"} className="h-[378px] w-full rounded-lg" /><div className="mt-3 grid grid-cols-4 gap-3">{listing.media.slice(0, 4).map((media, index) => <button key={media.url + index} type="button" aria-label={index === 3 && listing.media.length > 4 ? `View all ${listing.media.length} product images` : "Product image " + (index + 1)} onClick={() => { setActiveImage(index); if (index === 3 && listing.media.length > 4) setGalleryOpen(true); }} className={cn("relative min-w-0 overflow-hidden rounded-lg focus-visible:ring-2 focus-visible:ring-[#F75803]", index === activeImage && "ring-2 ring-[#F75803]")}><MediaPreview media={media} label={"Product image " + (index + 1)} className="aspect-square w-full" />{index === 3 && listing.media.length > 4 && <span className="absolute inset-0 flex items-center justify-center bg-black/50 font-medium text-white">+{listing.media.length - 4}</span>}</button>)}</div></div>
          <section aria-label="Basic information" className={cn(salesPanel, "min-w-0 px-4 py-6")}><h2 className="mb-3 font-medium leading-5">Basic information</h2><dl className="grid grid-cols-[139px_minmax(0,1fr)] items-center gap-x-3 gap-y-3">
            {[["Product name", listing.name || "Untitled listing"], ["Price", listing.basePrice == null ? "Not set" : money(listing.basePrice)], ["Category", listing.category], ["Created on", dateLabel(listing.createdAt)], ["Created by", listing.createdBy], ["Variants", String(listing.totalVariants ?? inventory.data?.length ?? "—")], ["Shipping address", addressText(listing.pickupAddress) || "Not set"], ["Processing duration", processingDuration]].map(([label, value]) => <div key={label} className="contents"><dt className="self-start text-[#808080]">{label}</dt><dd className="min-w-0 break-words font-medium leading-5">{value}</dd></div>)}
            <dt className="self-start text-[#808080]">Packaging</dt><dd className="break-words font-medium leading-5"><ListingPackageDetails variants={inventory.data || listing.variants} loading={inventory.loading} error={inventory.error} /></dd>
            <dt className="self-start text-[#808080]">Description</dt><dd className="min-w-0 self-start break-words font-medium leading-5">{listing.description || "No description added."}</dd>
          </dl></section>
        </div>
      </TabsContent>
      <TabsContent value="Inventory" className="mt-0"><ListingInventory listing={listing} /></TabsContent>
      <TabsContent value="Orders" className="mt-0"><p className="py-12 text-center text-[#808080]">Orders are not available for this listing yet.</p></TabsContent>
      <TabsContent value="Activity" className="mt-0"><ListingActivity listingId={listing.id} /></TabsContent>
      <TabsContent value="Creator listing" className="mt-0"><p className="py-12 text-center text-[#808080]">Creator listings are not available here yet.</p></TabsContent>
    </Tabs>
    <CatalogRequestState error={inventory.error} retry={inventory.reload} compact />
    <Dialog open={galleryOpen} onOpenChange={setGalleryOpen}><DialogContent closeIcon={<DesignIcon name="close-circle" size={24} />} className="INT400 max-h-[calc(100dvh-32px)] max-w-[720px] overflow-y-auto rounded-xl"><DialogHeader><DialogTitle>Product images</DialogTitle><DialogDescription>{listing.name || "Untitled listing"}</DialogDescription></DialogHeader><MediaPreview media={listing.media[activeImage]} label={listing.name || "Product image"} className="h-[340px] w-full rounded-lg" /><div className="grid grid-cols-4 gap-3">{listing.media.map((media, index) => <button key={media.url + index} type="button" aria-label={`Show product image ${index + 1}`} onClick={() => setActiveImage(index)} className={cn("overflow-hidden rounded-lg", activeImage === index && "ring-2 ring-[#F75803]")}><MediaPreview media={media} label={`Product image ${index + 1}`} className="aspect-square w-full" /></button>)}</div></DialogContent></Dialog>
    <Dialog open={deleteOpen} onOpenChange={open => { if (!busy) setDeleteOpen(open); }}>
      <DialogContent closeIcon={<DesignIcon name="close-circle" size={24} />} className="INT400 max-w-[420px] rounded-xl"><DialogHeader><DialogTitle>Delete listing?</DialogTitle><DialogDescription>Delete {listing.name || "this listing"} from your listings? This action cannot be undone.</DialogDescription></DialogHeader><CatalogRequestState error={error} /><DialogFooter><button disabled={busy} className={salesOutlineButton} onClick={() => setDeleteOpen(false)}>Cancel</button><button disabled={busy} className={cn(salesButton, "bg-[#C83532] hover:bg-[#B42C2A]")} onClick={() => void remove()}>{busy ? "Deleting…" : "Delete listing"}</button></DialogFooter></DialogContent>
    </Dialog>
  </div>;
}
