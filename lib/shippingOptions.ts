import { DropoffLocation, PickupOption, PickupOptions } from "@/types/fulfillment";

const text = (value: unknown) => typeof value === "string" ? value.trim() : "";

// Scheduling choices belong to the provider; never derive or replace their IDs.
export function pickupOptionDate(option?: PickupOption) {
  const value = option?.pickup_date ?? option?.date;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(value)) return undefined;
  if (value.length > 10 && Number.isNaN(Date.parse(value))) return undefined;
  // The calendar date is provided by the courier, not the timestamp's clock time.
  const day = value.slice(0, 10), date = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day ? day : undefined;
}

export function pickupOptionWindow(option: PickupOption) {
  const start = text(option.start_time) || text(option.time_from);
  const end = text(option.end_time) || text(option.time_to);
  return start && end ? `${start} – ${end}` : start || end;
}

export function pickupOptionLabel(option?: PickupOption) {
  if (!option) return undefined;
  const date = pickupOptionDate(option);
  const time = pickupOptionWindow(option);
  const day = date ? new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }) : "";
  return day && time ? `${day} · ${time}` : text(option.label) || day || time || undefined;
}

export function isSelectablePickupOption(option: PickupOption) {
  return !!text(option.option_id) && !!pickupOptionLabel(option);
}

export function pickupSelectionValid(options: PickupOptions | undefined, id: string) {
  if (!options) return false;
  return id ? options.pickup_options.some(option => option.option_id === id && isSelectablePickupOption(option)) : options.selection_required === false;
}

export function isSelectableDropoffLocation(location: DropoffLocation) {
  return !!text(location.location_id) && !!text(location.name) && !!text(location.address);
}
