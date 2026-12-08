"use client";

import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { ListingVariant } from "@/types/listings";
import { salesInput } from "./SalesPrimitives";
import { cn } from "@/lib/utils";

export function PackagingVariantSelect({ value, onChange, variants, disabled }: { value: string; onChange: (value: string) => void; variants: ListingVariant[]; disabled?: boolean }) {
  const choices = [
    { id: "all", label: "All variants", color: "" },
    ...variants.map(item => ({ id: item.id, label: [item.colorName || item.color, item.size || "Default size"].filter(Boolean).join(" · "), color: item.color })),
  ];

  return <div className="max-w-sm">
    <label htmlFor="packaging-variant" className="mb-1 block font-medium">Apply packaging to</label>
    <Select.Root value={value} onValueChange={onChange} disabled={disabled}>
      <Select.Trigger id="packaging-variant" aria-label="Apply packaging to" className={cn(salesInput, "flex items-center justify-between gap-3 text-left data-[state=open]:border-[#F75803]")}>
        <Select.Value />
        <Select.Icon><ChevronDown className="h-4 w-4 shrink-0 text-[#808080]" /></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content position="popper" sideOffset={6} className="INT400 z-50 max-h-[min(320px,var(--radix-select-content-available-height))] w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border border-[#E2E4E9] bg-white p-1.5 text-[14px] text-[#111810] shadow-lg">
          <Select.ScrollUpButton className="flex justify-center py-1 text-[#808080]"><ChevronUp className="h-4 w-4" /></Select.ScrollUpButton>
          <Select.Viewport>
            {choices.map(choice => <Select.Item key={choice.id} value={choice.id} textValue={choice.label} className="relative flex cursor-pointer select-none items-center gap-2 rounded-lg py-2.5 pl-3 pr-9 outline-none data-[highlighted]:bg-[#FFF5EF] data-[state=checked]:bg-[#FFEEE6] data-[state=checked]:text-[#F75803]">
              {choice.color && <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/10" style={{ backgroundColor: choice.color }} />}
              <Select.ItemText>{choice.label}</Select.ItemText>
              <Select.ItemIndicator className="absolute right-3"><Check className="h-4 w-4 text-[#F75803]" /></Select.ItemIndicator>
            </Select.Item>)}
          </Select.Viewport>
          <Select.ScrollDownButton className="flex justify-center py-1 text-[#808080]"><ChevronDown className="h-4 w-4" /></Select.ScrollDownButton>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  </div>;
}
