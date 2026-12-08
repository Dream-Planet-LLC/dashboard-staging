"use client";

import * as Popover from "@radix-ui/react-popover";
import { ListingCategory } from "@/types/listings";
import { salesInput } from "./SalesPrimitives";
import { DesignIcon } from "./DesignIcon";

export function ListingCategorySelect({ categories, value, onChange, disabled }: { categories: ListingCategory[]; value: string[]; onChange: (ids: string[]) => void; disabled?: boolean }) {
  const selected = categories.filter(item => value.includes(item.id));
  return <Popover.Root><Popover.Trigger asChild><button type="button" disabled={disabled} aria-label="Select category" className={`${salesInput} flex items-center justify-between gap-3 text-left`}><span className={selected.length ? "truncate" : "text-[#868C98]"}>{selected.length ? selected.map(item => item.name).join(", ") : "Select category"}</span><DesignIcon name="chevron" size={20} /></button></Popover.Trigger><Popover.Portal>
    <Popover.Content align="start" sideOffset={4} className="INT400 z-50 max-h-[300px] w-[var(--radix-popover-trigger-width)] overflow-y-auto rounded-md border border-[#E2E4E9] bg-white p-1 text-[14px] shadow-md">
      <div role="listbox" aria-label="Product categories" aria-multiselectable="true">{categories.map(category => <button type="button" role="option" aria-selected={value.includes(category.id)} key={category.id} onClick={() => onChange(value.includes(category.id) ? value.filter(id => id !== category.id) : [...value, category.id])} className="flex min-h-10 w-full items-center justify-between gap-3 rounded px-3 py-2 text-left text-[#111810] hover:bg-[#F1F5F9] focus-visible:bg-[#F1F5F9] focus-visible:outline-none"><span>{category.name}{category.status === "ARCHIVED" && <span className="ml-2 text-xs text-[#808080]">(Archived)</span>}</span><span className="h-[18px] w-[18px] shrink-0">{value.includes(category.id) && <DesignIcon name="check" size={18} color="#F75803" />}</span></button>)}</div>
      {!categories.length && <p className="p-3 text-[#808080]">No categories available.</p>}
    </Popover.Content>
  </Popover.Portal></Popover.Root>;
}
