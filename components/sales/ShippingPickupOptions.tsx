import { useState } from "react";
import { PickupOptions } from "@/types/fulfillment";
import { cn } from "@/lib/utils";
import { isSelectablePickupOption, pickupOptionDate, pickupOptionLabel, pickupOptionWindow } from "@/lib/shippingOptions";
import { DesignIcon } from "./DesignIcon";

const chip = "rounded-lg border border-[#E4E4E4] bg-white text-xs leading-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F75803] disabled:cursor-not-allowed disabled:opacity-50";
const selectedChip = "border-[#F75803] bg-[#FFEEE6] text-[#7E2D02]";

export function ShippingPickupOptions({ options, selected, disabled, onChange }: { options: PickupOptions; selected: string; disabled: boolean; onChange: (id: string) => void }) {
  const [date, setDate] = useState("");
  const available = options.pickup_options.filter(isSelectablePickupOption);
  const dated = available.length > 0 && available.every(option => pickupOptionDate(option));
  const dates = Array.from(new Set(available.map(pickupOptionDate).filter((value): value is string => !!value)));
  const selectedDate = pickupOptionDate(available.find(option => option.option_id === selected)) || date;
  return <div>
    <p className="flex items-center gap-2 font-medium leading-5"><DesignIcon namespace="shipping" name="calendar" />{!options.selection_required ? "Pickup window" : dated ? "Pickup date" : "Pickup date & time"}</p>
    {!options.selection_required ? <div className="mt-2 flex flex-wrap gap-2.5">{available.map(option => <p key={option.option_id} className="rounded-lg border border-[#E4E4E4] bg-[#F7F7F7] px-3 py-2">{pickupOptionLabel(option)}</p>)}</div> : dated ? <>
      <div role="group" aria-label="Pickup date" className="mt-2 flex flex-wrap gap-2.5">{dates.map(value => {
        const day = new Date(`${value}T00:00:00Z`);
        return <button type="button" key={value} disabled={disabled} aria-pressed={selectedDate === value} aria-label={day.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })} onClick={() => { setDate(value); onChange(""); }} className={cn(chip, "flex h-[46px] w-[68px] flex-col items-center justify-center gap-0.5", selectedDate === value && selectedChip)}><span className={selectedDate === value ? "text-[#F75803]" : "text-[#5B5B5B]"}>{day.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }).toUpperCase()}</span><span>{day.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}</span></button>;
      })}</div>
      {selectedDate && <div className="mt-5"><p className="flex items-center gap-2 font-medium leading-5"><DesignIcon namespace="shipping" name="clock" />Pickup time / option</p><div role="group" aria-label="Pickup time" className="mt-2 flex flex-wrap gap-2">{available.filter(option => pickupOptionDate(option) === selectedDate).map(option => <button type="button" key={option.option_id} disabled={disabled} aria-pressed={selected === option.option_id} onClick={() => onChange(option.option_id)} className={cn(chip, "min-h-[34px] px-3 py-2", selected === option.option_id && selectedChip)}>{pickupOptionWindow(option) || pickupOptionLabel(option)}</button>)}</div></div>}
    </> : <div role="group" aria-label="Pickup date and time" className="mt-2 flex flex-wrap gap-2.5">{available.map(option => <button type="button" key={option.option_id} disabled={disabled} aria-pressed={selected === option.option_id} onClick={() => onChange(option.option_id)} className={cn(chip, "min-h-[46px] min-w-[68px] px-3 py-2", selected === option.option_id && selectedChip)}>{pickupOptionLabel(option)}</button>)}</div>}
    {available.length < options.pickup_options.length && <p role="alert" className="mt-2 text-[#C83532]">The courier returned pickup options without scheduling details. Reload courier rates or choose another courier or method.</p>}
    {!options.pickup_options.length && options.selection_required && <p role="status" className="mt-2 text-[#808080]">No pickup slots available for this courier. Reload rates or choose another courier or shipping method.</p>}
    {!options.selection_required && <p className="mt-2 text-[#808080]">This courier does not require you to choose a pickup date or time. You can confirm without selecting a slot.</p>}
  </div>;
}
