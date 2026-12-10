import { useState } from "react";
import { PickupOption, PickupOptions } from "@/types/fulfillment";
import { cn } from "@/lib/utils";
import { DesignIcon } from "./DesignIcon";

// Preserve opaque provider IDs even when slots can be grouped into dates and times.
function optionDate(option: PickupOption) {
  const value = option.pickup_date ?? option.date;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null;
}
export function pickupOptionLabel(option?: PickupOption) {
  if (!option) return undefined;
  const date = optionDate(option);
  if (!date || typeof option.start_time !== "string" || typeof option.end_time !== "string") return option.label;
  return `${new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })} · ${option.start_time} – ${option.end_time}`;
}
const chip = "rounded-lg border border-[#E4E4E4] bg-white text-xs leading-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F75803] disabled:cursor-not-allowed disabled:opacity-50";
const selectedChip = "border-[#F75803] bg-[#FFEEE6] text-[#7E2D02]";

export function ShippingPickupOptions({ options, selected, disabled, onChange }: { options: PickupOptions; selected: string; disabled: boolean; onChange: (id: string) => void }) {
  const [date, setDate] = useState("");
  const dated = options.pickup_options.length > 0 && options.pickup_options.every(option => optionDate(option));
  const dates = Array.from(new Set(options.pickup_options.map(optionDate).filter((value): value is string => !!value)));
  const selectedDate = optionDate(options.pickup_options.find(option => option.option_id === selected) || { option_id: "", label: "" }) || date;
  return <div>
    <p className="flex items-center gap-2 font-medium leading-5"><DesignIcon namespace="shipping" name="calendar" />{dated ? "Pickup date" : "Pickup date & time"}</p>
    {dated ? <>
      <div role="group" aria-label="Pickup date" className="mt-2 flex flex-wrap gap-2.5">{dates.map(value => {
        const day = new Date(`${value}T00:00:00Z`);
        return <button type="button" key={value} disabled={disabled} aria-pressed={selectedDate === value} aria-label={day.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })} onClick={() => { setDate(value); onChange(""); }} className={cn(chip, "flex h-[46px] w-[68px] flex-col items-center justify-center gap-0.5", selectedDate === value && selectedChip)}><span className={selectedDate === value ? "text-[#F75803]" : "text-[#5B5B5B]"}>{day.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }).toUpperCase()}</span><span>{day.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}</span></button>;
      })}</div>
      {selectedDate && <div className="mt-5"><p className="flex items-center gap-2 font-medium leading-5"><DesignIcon namespace="shipping" name="clock" />Pickup time</p><div role="group" aria-label="Pickup time" className="mt-2 flex flex-wrap gap-2">{options.pickup_options.filter(option => optionDate(option) === selectedDate).map(option => <button type="button" key={option.option_id} disabled={disabled} aria-pressed={selected === option.option_id} onClick={() => onChange(option.option_id)} className={cn(chip, "min-h-[34px] px-3 py-2", selected === option.option_id && selectedChip)}>{typeof option.start_time === "string" && typeof option.end_time === "string" ? `${option.start_time} – ${option.end_time}` : option.label}</button>)}</div></div>}
    </> : <div role="group" aria-label="Pickup date and time" className="mt-2 flex flex-wrap gap-2.5">{options.pickup_options.map(option => <button type="button" key={option.option_id} disabled={disabled} aria-pressed={selected === option.option_id} onClick={() => onChange(option.option_id)} className={cn(chip, "min-h-[46px] min-w-[68px] px-3 py-2", selected === option.option_id && selectedChip)}>{option.label}</button>)}</div>}
    {!options.pickup_options.length && <p className="mt-2 text-[#808080]">{options.selection_required ? "No pickup slots available. Reload rates or choose drop-off/manual delivery." : "This courier does not require a pickup slot selection."}</p>}
  </div>;
}
