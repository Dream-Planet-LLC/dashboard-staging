"use client";

import { useState } from "react";
import { ListingVariant } from "@/types/listings";
import { listingColors, listingSizes } from "@/constants/catalog";
import { DesignIcon } from "./DesignIcon";
import { ColorPicker } from "./ColorPicker";
import { SalesSelect } from "./SalesSelect";
import { salesInput, salesOutlineButton, salesPanel } from "./SalesPrimitives";
import { cn } from "@/lib/utils";
import { pendingVariantCombinations } from "@/lib/listingVariants";

type Props = {
  colors: string[];
  sizes: string[];
  variants: ListingVariant[];
  basePrice: number;
  onOptionsChange: (colors: string[], sizes: string[]) => void;
  onChange: (variants: ListingVariant[]) => void;
};

function VariantCheckbox({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return <button type="button" role="checkbox" aria-checked={checked} aria-label={label} onClick={onChange} className="flex h-6 w-6 items-center justify-center rounded outline-none focus-visible:ring-2 focus-visible:ring-[#F75803]">{checked ? <span className="flex h-[19px] w-[19px] items-center justify-center rounded-sm bg-[#F75803]"><DesignIcon name="check" size={16} /></span> : <DesignIcon name="checkbox" size={24} />}</button>;
}

export function VariantEditor({ colors, sizes, variants, basePrice, onOptionsChange, onChange }: Props) {
  const [palette, setPalette] = useState(() => [...listingColors, ...Array.from(new Map(variants.filter(item => item.color && !listingColors.some(color => color.value.toLowerCase() === item.color.toLowerCase())).map(item => [item.color.toLowerCase(), { name: item.colorName || item.color, value: item.color }])).values())]);
  const [selected, setSelected] = useState<string[]>([]);
  const [sort, setSort] = useState<{ key: "price" | "stock"; ascending: boolean } | null>(null);
  const [bulkPrice, setBulkPrice] = useState("");
  const [bulkStock, setBulkStock] = useState("");
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const selectedIds = selected.filter((id) => variants.some((item) => item.id === id));
  const effective = variants.map(item => ({ ...item, price: item.priceOverride ?? basePrice }));
  const rows = sort ? effective.sort((a, b) => (a[sort.key] - b[sort.key]) * (sort.ascending ? 1 : -1)) : effective;
  const update = (id: string, patch: Partial<ListingVariant>) => onChange(variants.map((item) => item.id === id ? { ...item, ...patch } : item));
  const colorOptions = [{ value: "none", label: "No color" }, ...Array.from(new Set([...palette.map((item) => item.value), ...colors, ...variants.map((item) => item.color)].filter(Boolean))).map((value) => ({ value, label: variants.find(item => item.color === value)?.colorName || palette.find((item) => item.value === value)?.name || value, color: value }))];
  const pending = pendingVariantCombinations(colors, sizes, variants);
  const addVariants = () => onChange([...variants, ...pending.map(({ color, size }) => ({ id: crypto.randomUUID(), color, size, colorName: color ? colorOptions.find(option => option.value === color)?.label || color : null, price: basePrice, priceOverride: null, stock: 0, reserved: 0 }))]);
  const sortBy = (key: "price" | "stock") => setSort((current) => ({ key, ascending: current?.key !== key || !current.ascending }));

  return (
    <section className={salesPanel} aria-labelledby="variants-heading">
      <h2 id="variants-heading" className="mb-5 font-medium text-black">Variants</h2>
      <fieldset><legend className="mb-2 text-[12px] leading-4 text-black">Colors</legend>
        <div className="flex flex-wrap items-center gap-3">
          {palette.map((color) => <button key={color.value} type="button" aria-label={color.name} aria-pressed={colors.includes(color.value)} onClick={() => onOptionsChange(colors.includes(color.value) ? colors.filter((value) => value !== color.value) : [...colors, color.value], sizes)} className="flex h-6 w-6 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#808080] focus-visible:ring-offset-2" style={{ backgroundColor: color.value }}>{colors.includes(color.value) && <DesignIcon name="check" size={16} />}</button>)}
          <ColorPicker selected={colors} onAdd={(value) => { if (!palette.some((item) => item.value === value)) setPalette((current) => [...current, { name: value, value }]); if (!colors.includes(value)) onOptionsChange([...colors, value], sizes); }} />
        </div>
        {colors.length > 0 && <p className="mt-2 text-[12px] leading-4 text-[#808080]">Selected: {colors.length} {colors.length === 1 ? "color" : "colors"}</p>}
      </fieldset>
      {!variants.some(item => !item.size && !item.color) && <button type="button" className={cn(salesOutlineButton, "mt-4")} onClick={() => onChange([...variants, { id: crypto.randomUUID(), size: "", color: "", colorName: null, price: basePrice, priceOverride: null, stock: 0, reserved: 0 }])}>Add variant without color or size</button>}
      <fieldset className="mt-5"><legend className="mb-2 text-[12px] leading-4 text-black">Sizes</legend>
        <div className="flex flex-wrap gap-1.5">{listingSizes.map((size) => <button key={size} type="button" aria-pressed={sizes.includes(size)} onClick={() => onOptionsChange(colors, sizes.includes(size) ? sizes.filter((value) => value !== size) : [...sizes, size])} className={cn("h-7 w-16 rounded-md border text-[12px] leading-4", sizes.includes(size) ? "border-[#F75803] bg-[#FFEEE6] text-[#525866]" : "border-[#E2E4E9] bg-white text-[#525866]")}>{size}</button>)}</div>
      </fieldset>
      <button type="button" onClick={addVariants} disabled={!pending.length} className="mt-5 inline-flex h-6 items-center gap-1 rounded text-[14px] font-medium leading-5 tracking-[-0.015em] text-[#F75803] outline-none focus-visible:ring-2 focus-visible:ring-[#F75803] disabled:cursor-not-allowed disabled:opacity-40"><DesignIcon name="variant-add" size={24} />{pending.length ? `Add ${pending.length} ${pending.length === 1 ? "variant" : "variants"}` : "Add variants"}</button>
      {variants.length > 0 && <>
        {selectedIds.length > 0 && <div className="mt-5 flex flex-wrap items-center gap-2 rounded bg-[#F7F7F7] p-2">
          <span className="text-[12px] text-[#808080]">{selectedIds.length} selected</span>
          <input aria-label="Bulk price" placeholder="Price" type="number" min={0} value={bulkPrice} onChange={(event) => setBulkPrice(event.target.value)} className={cn(salesInput, "h-8 w-24 rounded-lg")} />
          <input aria-label="Bulk stock" placeholder="Stock" type="number" min={0} step={1} value={bulkStock} onChange={(event) => setBulkStock(event.target.value)} className={cn(salesInput, "h-8 w-24 rounded-lg")} />
          <button type="button" className={salesOutlineButton} onClick={() => onChange(variants.map((item) => selectedIds.includes(item.id) ? { ...item, ...(bulkPrice !== "" ? { price: Math.max(0, Number(bulkPrice) || 0), priceOverride: Math.max(0, Number(bulkPrice) || 0) } : {}), ...(bulkStock !== "" ? { stock: Math.max(item.reserved, Math.floor(Number(bulkStock) || 0)) } : {}) } : item))}>Apply</button>
          <button type="button" disabled={variants.some(item => selectedIds.includes(item.id) && item.reserved > 0)} aria-label="Delete selected variants" className="p-1 disabled:opacity-40" onClick={() => { onChange(variants.filter((item) => !selectedIds.includes(item.id))); setSelected([]); }}><DesignIcon name="trash" size={20} /></button>
        </div>}
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[620px] table-fixed border-collapse text-left">
            <colgroup><col className="w-12" />{[0, 1, 2, 3].map((index) => <col key={index} />)}<col className="w-12" /></colgroup>
            <thead className="h-10 bg-[#F7F7F7] text-[#808080]"><tr>
              <th className="px-3"><VariantCheckbox checked={selectedIds.length === variants.length} onChange={() => setSelected(selectedIds.length === variants.length ? [] : variants.map((item) => item.id))} label="Select all variants" /></th>
              <th className="px-3 font-medium">Size</th><th className="px-3 font-medium">Color</th>
              {(["price", "stock"] as const).map((key) => <th key={key} className="px-3 font-medium" aria-sort={sort?.key === key ? sort.ascending ? "ascending" : "descending" : "none"}><button type="button" className="flex items-center gap-2" onClick={() => sortBy(key)}>{key === "price" ? "Price" : "Stock"}<DesignIcon name="sort" size={16} /></button></th>)}<th><span className="sr-only">Actions</span></th>
            </tr></thead>
            <tbody>{rows.map((variant) => <tr key={variant.id} className="h-[60px]">
              <td className="border-b border-[#F1F1F1] px-3"><VariantCheckbox checked={selectedIds.includes(variant.id)} label={`Select ${variant.size} ${variant.color}`} onChange={() => setSelected((current) => current.includes(variant.id) ? current.filter((id) => id !== variant.id) : [...current, variant.id])} /></td>
              <td className="border-b border-[#F1F1F1] px-3"><SalesSelect label={`Size for variant ${variant.id}`} value={variant.size || "none"} onChange={(value) => update(variant.id, { size: value === "none" ? "" : value })} options={[{ value: "none", label: "No size" }, ...Array.from(new Set([...listingSizes, ...variants.map(item => item.size)].filter(Boolean))).map((value) => ({ value, label: value }))]} compact className="h-9 w-[88px] rounded-lg border-[#E2E4E9] text-[#111810] shadow-[0_1px_2px_#00000005]" /></td>
              <td className="border-b border-[#F1F1F1] px-3"><SalesSelect label={`Color for variant ${variant.id}`} value={variant.color || "none"} onChange={(value) => update(variant.id, { color: value === "none" ? "" : value, colorName: value === "none" ? null : colorOptions.find(item => item.value === value)?.label || value })} options={colorOptions} colorOnly compact iconName="variant-color-chevron" iconSize={16} className="h-9 w-[52px] gap-4 border-0 px-0" /></td>
              <td className="border-b border-[#F1F1F1] px-3"><input aria-label={`Price for ${variant.size || "default"} ${variant.color}`} type="text" inputMode="decimal" placeholder={String(basePrice)} value={priceDrafts[variant.id] ?? (variant.priceOverride == null ? "" : String(variant.priceOverride))} onFocus={() => setPriceDrafts((current) => ({ ...current, [variant.id]: variant.priceOverride == null ? "" : String(variant.priceOverride) }))} onBlur={() => setPriceDrafts((current) => { const next = { ...current }; delete next[variant.id]; return next; })} onChange={(event) => { const value = event.target.value.replace(/,/g, ""); if (/^[0-9]*([.][0-9]{0,2})?$/.test(value)) { setPriceDrafts((current) => ({ ...current, [variant.id]: value })); update(variant.id, { price: value === "" ? basePrice : Number(value), priceOverride: value === "" ? null : Number(value) }); } }} className={cn(salesInput, "h-9 rounded-lg px-2 text-[#868C98]")} /><span className="text-[10px] text-[#808080]">{variant.priceOverride == null ? "Uses base price" : "Override; clear to use base price"}</span></td>
              <td className="border-b border-[#F1F1F1] px-3"><input aria-label={`Stock for ${variant.size} ${variant.color}`} type="number" min={variant.reserved} step={1} value={variant.stock} onChange={(event) => update(variant.id, { stock: Math.max(0, Math.floor(Number(event.target.value) || 0)) })} className={cn(salesInput, "h-9 rounded-lg px-2 text-[#868C98]")} /></td>
              <td className="border-b border-[#F1F1F1] px-3"><button type="button" disabled={variant.reserved > 0} title={variant.reserved > 0 ? "Reserved stock prevents deletion" : undefined} aria-label={`Delete ${variant.size} ${variant.color} variant`} onClick={() => onChange(variants.filter((item) => item.id !== variant.id))} className="flex h-6 w-6 items-center justify-center disabled:opacity-40"><DesignIcon name="trash" size={20} /></button></td>
            </tr>)}</tbody>
          </table>
        </div>
        <p className="mt-3 flex min-h-9 items-center gap-2 rounded-sm bg-[#FFEEE6] p-2 text-[12px] leading-4 text-[#F75803]"><DesignIcon name="info-orange" size={20} className="shrink-0" />You can edit the price and stock for each variant, or use bulk actions to apply the same values.</p>
      </>}
    </section>
  );
}
