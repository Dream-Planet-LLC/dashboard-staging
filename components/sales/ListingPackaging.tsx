"use client";

import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { packagingPresets, PackagingPreset } from "@/constants/packaging";
import { useCatalogQuery } from "@/hooks/useCatalogQuery";
import { CatalogError, catalogErrorMessage } from "@/lib/catalogApi";
import { isFulfillablePackage, resolvePackagingPreset, savedPackageLabel } from "@/lib/packagingPresets";
import { packageSummary, shippingPackagesApi } from "@/lib/shippingPackagesApi";
import { ShippingPackage } from "@/types/shippingPackages";
import { cn } from "@/lib/utils";
import { DesignIcon } from "./DesignIcon";
import { CatalogRequestState } from "./CatalogRequestState";
import { salesInput, salesOutlineButton } from "./SalesPrimitives";

const emptyDimensions = { length: "", width: "", height: "", weight: "" };
const cardClass = "flex h-[180px] min-w-0 flex-col gap-2.5 rounded-lg border p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#F75803]";
const dimensionsOf = (item: ShippingPackage) => ({ length: String(item.length), width: String(item.width), height: String(item.height), weight: String(item.weight) });

function PackageRadio({ checked }: { checked: boolean }) {
  return <DesignIcon namespace={checked ? "shipping" : "sales"} name={checked ? "radio-checked" : "packaging-radio"} size={22} />;
}

export function ListingPackaging({ value, onChange, disabled }: { value: number | null; onChange: (id: number) => void; disabled?: boolean }) {
  const result = useCatalogQuery("listing-packaging", shippingPackagesApi.all);
  const [open, setOpen] = useState(false);
  const [dimensions, setDimensions] = useState(emptyDimensions);
  const [activePreset, setActivePreset] = useState<PackagingPreset | null>(null);
  const [created, setCreated] = useState<ShippingPackage[]>([]);
  const [lastCustom, setLastCustom] = useState<ShippingPackage | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const [checking, setChecking] = useState(false);
  const inFlight = useRef(false);
  const checkedData = useRef<ShippingPackage[] | undefined>();
  const packages = Array.from(new Map([...(result.data ?? []), ...created].map(item => [item.id, item])).values());
  const standardChoices = packagingPresets.map(preset => ({ preset, record: resolvePackagingPreset(packages, preset, value) }));
  const standardIds = new Set(standardChoices.flatMap(choice => choice.record ? [choice.record.id] : []));
  const savedCustoms = packages.filter(item => !standardIds.has(item.id));
  const selectedCustom = lastCustom || savedCustoms.find(item => item.id === value);
  const choicesDisabled = disabled || saving || result.loading || !!result.error;
  const applySaved = (saved: ShippingPackage) => {
    setCreated(previous => [...previous.filter(item => item.id !== saved.id), saved]);
    if (!activePreset) setLastCustom(saved);
    onChange(saved.id); setUncertain(false); setOpen(false);
  };
  const editCustom = () => {
    if (uncertain) { setOpen(true); return; }
    setActivePreset(null); setDimensions(selectedCustom ? dimensionsOf(selectedCustom) : emptyDimensions);
    setError(""); setOpen(true);
  };
  const chooseStandard = (preset: PackagingPreset, record?: ShippingPackage) => {
    if (record) { onChange(record.id); return; }
    if (uncertain) { setOpen(true); return; }
    setActivePreset(preset);
    setDimensions({ length: String(preset.length), width: String(preset.width), height: preset.height === undefined ? "" : String(preset.height), weight: "" });
    setError(""); setOpen(true);
  };
  useEffect(() => {
    if (!checking || result.loading) return;
    if (result.error) { setChecking(false); setError(result.error); return; }
    if (result.data === checkedData.current) return;
    setChecking(false);
    const expectedName = activePreset?.name || `Custom package (${packageSummary({ length: Number(dimensions.length), width: Number(dimensions.width), height: Number(dimensions.height), weight: Number(dimensions.weight) })})`;
    const saved = result.data?.find(item => isFulfillablePackage(item) && item.name === expectedName && item.size_unit === "cm" && item.weight_unit === "kg" && item.type === (activePreset?.type || "box") && ["length", "width", "height", "weight"].every(key => Number(item[key]) === Number(dimensions[key as keyof typeof dimensions])));
    if (saved) applySaved(saved);
    else { setUncertain(false); setError("No saved packaging with these dimensions was found. You can retry."); }
  }, [checking, result.loading, result.error, result.data, dimensions, activePreset, onChange]);
  const save = async () => {
    if (inFlight.current || uncertain) return;
    setError("");
    const values = { length: Number(dimensions.length), width: Number(dimensions.width), height: Number(dimensions.height), weight: Number(dimensions.weight) };
    if (Object.values(values).some(number => !Number.isFinite(number) || number <= 0)) { setError("Enter positive length, width, height and weight."); return; }
    inFlight.current = true; setSaving(true);
    try {
      const saved = await shippingPackagesApi.create(values, activePreset ? { name: activePreset.name, type: activePreset.type, description: activePreset.description } : undefined);
      applySaved(saved); result.reload();
    } catch (error) {
      setError(catalogErrorMessage(error));
      if (error instanceof CatalogError && (error.status === undefined || error.status >= 500)) setUncertain(true);
    } finally { inFlight.current = false; setSaving(false); }
  };

  return <>
    <CatalogRequestState loading={result.loading} error={result.error} retry={result.reload} loadingLabel="Loading packaging…" />
    <div role="radiogroup" aria-label="Packaging options" className="grid grid-cols-1 gap-x-4 gap-y-5 md:grid-cols-2">
      {standardChoices.map(({ preset, record }) => {
        const checked = !!record && value === record.id;
        return <button type="button" key={preset.key} role="radio" aria-label={preset.name} aria-checked={checked} disabled={choicesDisabled} onClick={() => chooseStandard(preset, record)} className={cn(cardClass, checked ? "border-[#F75803] bg-[#FFEEE6]" : "border-[#E4E4E4] bg-white")}>
          <span className="flex h-14 w-full shrink-0 items-center justify-between"><img src={preset.image} alt="" className="h-14 w-[88px] object-contain object-left" /><PackageRadio checked={checked} /></span>
          <span className="min-w-0"><span className="block text-[16px] font-medium leading-6 tracking-[-0.015em]">{preset.name}</span><span className="mt-0.5 block text-[12px] leading-4 text-[#5B5B5B]">{preset.description}</span><span className="mt-0.5 block text-[12px] leading-4 text-[#5B5B5B]">{preset.dimensionsLabel}</span></span>
        </button>;
      })}
      <div className={cn(cardClass, "border-dashed border-[#C8C8C8] bg-white")}>
        <div className="flex h-14 shrink-0 items-center justify-between"><img src="/images/packaging/custom-package.png" alt="" className="h-14 w-[88px] object-contain object-left" /><button type="button" disabled={choicesDisabled} aria-label="Set custom package dimensions" aria-haspopup="dialog" onClick={editCustom} className="rounded outline-none focus-visible:ring-2 focus-visible:ring-[#F75803]"><DesignIcon name="chevron-right" size={20} color="#F75803" /></button></div>
        <div><p className="text-[16px] font-medium leading-6 tracking-[-0.015em]">Custom package</p><p className="mt-0.5 text-[12px] leading-4 text-[#5B5B5B]">{selectedCustom ? packageSummary(selectedCustom) : "Custom dimensions"}</p><button type="button" onClick={editCustom} disabled={choicesDisabled} className="mt-0.5 text-[14px] leading-5 text-[#F75803]">Edit dimensions</button></div>
      </div>
      {savedCustoms.map(item => {
        const checked = value === item.id;
        return <button type="button" key={item.id} role="radio" aria-label={`Saved package: ${savedPackageLabel(item)}`} aria-checked={checked} disabled={choicesDisabled || !isFulfillablePackage(item)} onClick={() => { setLastCustom(item); onChange(item.id); }} className={cn(cardClass, checked ? "border-[#F75803] bg-[#FFEEE6]" : "border-[#E4E4E4] bg-white")}>
          <span className="flex h-14 w-full shrink-0 items-center justify-between"><img src="/images/packaging/custom-package.png" alt="" className="h-14 w-[88px] object-contain object-left" /><PackageRadio checked={checked} /></span>
          <span><span className="block text-[16px] font-medium leading-6 tracking-[-0.015em]">{savedPackageLabel(item)}</span><span className="mt-0.5 block text-[12px] leading-4 text-[#5B5B5B]">{item.length} x {item.width} x {item.height} {item.size_unit}</span><span className="mt-0.5 block text-[12px] leading-4 text-[#5B5B5B]">{isFulfillablePackage(item) ? "Custom dimension" : "Incomplete provider packaging; create a configured package"}</span></span>
        </button>;
      })}
    </div>
    <Dialog.Root open={open} onOpenChange={value => { if (!saving) setOpen(value); }}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-50 bg-black/25" /><Dialog.Content onEscapeKeyDown={event => { if (saving) event.preventDefault(); }} onPointerDownOutside={event => { if (saving) event.preventDefault(); }} className="INT400 fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] max-w-[671px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-[#E4E4E4] bg-white text-[14px] leading-5 text-[#111810]">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#F1F1F1] px-6"><Dialog.Title className="text-[16px] font-medium leading-6 tracking-[-0.015em]">Custom packaging</Dialog.Title><Dialog.Close disabled={saving} aria-label="Close custom packaging" className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#F75803]"><DesignIcon name="packaging-close" size={24} /></Dialog.Close><Dialog.Description className="sr-only">{activePreset ? `Enter the weight${activePreset.height === undefined ? " and thickness" : ""} for ${activePreset.name}.` : "Set the package dimensions in centimetres and weight in kilograms."}</Dialog.Description></header>
      <div className="min-h-0 overflow-y-auto px-6 py-7"><div className="grid gap-5 sm:grid-cols-[261px_minmax(0,1fr)]"><img src="/images/packaging/dimensions.png" alt="Package dimensions: length, width and height" className="mx-auto h-[180px] w-[202px] rounded-lg object-contain sm:h-[232px] sm:w-[261px]" /><div className="min-w-0">
        <p className="mb-2.5 font-medium">Dimensions</p><div className="grid grid-cols-3 gap-2.5">{(["length", "width", "height"] as const).map(key => <label key={key} className="min-w-0 rounded-md border border-[#E4E4E4] px-2 py-3 sm:px-3"><span className="block text-[12px] capitalize leading-4 text-[#5B5B5B]">{key}</span><span className="mt-1 flex flex-col items-start gap-1 sm:flex-row sm:items-center"><input disabled={saving || uncertain} readOnly={!!activePreset && activePreset[key] !== undefined} aria-label={`Package ${key}`} type="number" min="0.01" step="any" value={dimensions[key]} onChange={event => setDimensions(previous => ({ ...previous, [key]: event.target.value }))} className="min-w-0 w-full flex-1 appearance-none bg-transparent text-[14px] leading-6 outline-none [appearance:textfield] sm:w-auto [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" /><span className="text-[12px] text-[#5B5B5B]">cm</span></span></label>)}</div>
        <label className="mt-4 block"><span className="mb-1 block font-medium">Weight (KG)* <span className="text-[#375DFB]">*</span></span><input disabled={saving || uncertain} aria-label="Package weight" type="number" min="0.01" step="any" value={dimensions.weight} onChange={event => setDimensions(previous => ({ ...previous, weight: event.target.value }))} placeholder="e.g. 2" className={salesInput} /></label>
      </div></div>{error && <p role="alert" className="mt-4 text-[#C83532]">{error}</p>}{uncertain && <button type="button" disabled={checking} className={`${salesOutlineButton} mt-3`} onClick={() => { checkedData.current = result.data; setChecking(true); result.reload(); }}>{checking ? "Checking…" : "Check saved packaging"}</button>}</div>
      <footer className="flex min-h-[77px] shrink-0 items-center justify-between gap-3 border-t border-[#F1F1F1] px-6 py-4"><Dialog.Close disabled={saving} className="h-11 w-[100px] rounded-md border border-[#E4E4E4] bg-white">Cancel</Dialog.Close><button type="button" disabled={saving || uncertain} onClick={() => void save()} className="h-11 w-[170px] rounded-md bg-[#F75803] text-white disabled:opacity-50">{saving ? "Saving…" : "Save packaging"}</button></footer>
    </Dialog.Content></Dialog.Portal></Dialog.Root>
  </>;
}
