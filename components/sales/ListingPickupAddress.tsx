"use client";

import { salesInput } from "./SalesPrimitives";
import { SalesSelect } from "./SalesSelect";
import { pickupAddressKey, pickupAddressLabel, SavedPickupAddress } from "@/lib/savedPickupAddresses";
import { useEffect, useRef, useState } from "react";
import PhoneInput, { CountryData as PhoneCountryData } from "react-phone-input-2";
import { ListingPickupAddress as PickupAddress } from "@/types/listings";
import { AddressPrediction, loadGooglePlaces, pickupFromGoogle } from "@/lib/googlePlaces";
import { normalizePickupPhone, phoneInputToInternational } from "@/lib/listingPickupContact";

export function ListingPickupAddress({ value, text, contact, savedAddresses, enteringAddress, onEntryModeChange, onTextChange, onChange, onContactChange, disabled }: { value: PickupAddress | null; text: string; contact: { contact_name: string; phone_number: string; email: string }; savedAddresses: SavedPickupAddress[]; enteringAddress: boolean; onEntryModeChange: (entering: boolean) => void; onTextChange: (value: string) => void; onChange: (value: PickupAddress | null) => void; onContactChange: (contact: { contact_name: string; phone_number: string; email: string }) => void; disabled?: boolean }) {
  const [focused, setFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<AddressPrediction[]>([]);
  const [active, setActive] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [phoneCountry, setPhoneCountry] = useState(value?.country_code?.toLowerCase() || "ng");
  useEffect(() => { if (value?.country_code) setPhoneCountry(value.country_code.toLowerCase()); }, [value?.country_code]);
  const session = useRef<object>();
  const generation = useRef(0);
  const mounted = useRef(true);
  const selectedId = savedAddresses.find(option => value && pickupAddressKey(option.address) === pickupAddressKey(value))?.id || (value ? "current" : "new");
  const addressOptions = [...(selectedId === "current" && value ? [{ value: "current", label: pickupAddressLabel(value) }] : []), ...savedAddresses.map(option => ({ value: option.id, label: option.label })), { value: "new", label: "Add new address" }];
  const resetLookup = () => { generation.current++; setBusy(false); setError(""); setSuggestions([]); setFocused(false); session.current = undefined; };
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; generation.current++; }; }, []);
  useEffect(() => {
    if (!focused || value || text.trim().length < 3) { setSuggestions([]); setBusy(false); return; }
    let current = true;
    const timer = setTimeout(async () => {
      setBusy(true); setError("");
      try {
        const places = await loadGooglePlaces();
        session.current ||= new places.AutocompleteSessionToken();
        const result = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({ input: text, sessionToken: session.current });
        if (current) { setSuggestions(result.suggestions.flatMap(item => item.placePrediction ? [item.placePrediction] : [])); setActive(-1); }
      } catch { if (current) { setError("Google address suggestions are unavailable. Check Maps/Places access and try typing again."); setSuggestions([]); } }
      finally { if (current) setBusy(false); }
    }, 300);
    return () => { current = false; clearTimeout(timer); };
  }, [text, focused, value]);
  const select = async (prediction: AddressPrediction) => {
    const request = ++generation.current; setBusy(true); setError(""); setSuggestions([]);
    try {
      const place = prediction.toPlace();
      await place.fetchFields({ fields: ["addressComponents", "formattedAddress", "location"] });
      if (!mounted.current || request !== generation.current) return;
      const address = pickupFromGoogle(place, { contact_name: contact.contact_name.trim(), phone_number: normalizePickupPhone(contact.phone_number) || null, email: contact.email.trim().toLowerCase() || null });
      onTextChange(address.formatted_address || address.address1); onChange(address); setFocused(false); onEntryModeChange(false); session.current = undefined;
    } catch (error) { if (mounted.current && request === generation.current) setError(error instanceof Error ? error.message : "Select another address."); }
    finally { if (mounted.current && request === generation.current) setBusy(false); }
  };
  const updateContact = (key: keyof typeof contact, text: string) => {
    const next = { ...contact, [key]: text };
    onContactChange(next);
    if (value) onChange({ ...value, contact_name: next.contact_name.trim(), phone_number: normalizePickupPhone(next.phone_number) || null, email: next.email.trim().toLowerCase() || null });
  };
  return <div className="space-y-3">
    {enteringAddress ? <div className="relative">
      <input id="pickup-address" role="combobox" aria-label="Pickup address" aria-autocomplete="list" aria-expanded={suggestions.length > 0} aria-controls="pickup-address-options" aria-activedescendant={active >= 0 ? `pickup-option-${active}` : undefined} autoComplete="off" autoFocus value={text} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onChange={event => { generation.current++; setSuggestions([]); setActive(-1); setBusy(false); onTextChange(event.target.value); onChange(null); setError(""); setFocused(true); }} onKeyDown={event => {
        if (event.key === "ArrowDown" && suggestions.length) { event.preventDefault(); setActive(previous => (previous + 1) % suggestions.length); }
        if (event.key === "ArrowUp" && suggestions.length) { event.preventDefault(); setActive(previous => (previous - 1 + suggestions.length) % suggestions.length); }
        if (event.key === "Enter" && suggestions.length) { event.preventDefault(); void select(suggestions[Math.max(0, active)]); }
        if (event.key === "Escape") { setSuggestions([]); setFocused(false); }
      }} disabled={disabled} placeholder="Enter pickup address" className={salesInput} />
      {suggestions.length > 0 && <div className="absolute inset-x-0 top-full z-30 mt-1 rounded-lg border border-[#E4E4E4] bg-white shadow-lg"><ul id="pickup-address-options" role="listbox" aria-label="Google address suggestions" className="max-h-60 overflow-y-auto">{suggestions.map((prediction, index) => <li key={index} id={`pickup-option-${index}`} role="option" aria-selected={active === index} onMouseDown={event => event.preventDefault()} onClick={() => void select(prediction)} className={`cursor-pointer px-3 py-3 hover:bg-[#FFEEE6] ${active === index ? "bg-[#FFEEE6]" : ""}`}>{prediction.text.toString()}</li>)}</ul><div className="flex justify-end border-t p-2"><img src="https://developers.google.com/static/maps/documentation/images/google_on_white.png" alt="Powered by Google" width={120} height={18} /></div></div>}
      <button type="button" disabled={disabled} onClick={() => { resetLookup(); onEntryModeChange(false); }} className="mt-1 text-xs text-[#F75803] underline">Choose a saved pickup address</button>
    </div> : <SalesSelect id="pickup-address" label="Pickup address" value={value ? selectedId : ""} placeholder="Select pickup address" disabled={disabled} onChange={id => {
      const option = savedAddresses.find(item => item.id === id);
      if (option) { resetLookup(); onTextChange(pickupAddressLabel(option.address)); onContactChange({ contact_name: option.address.contact_name, phone_number: option.address.phone_number || "", email: option.address.email || "" }); onChange({ ...option.address }); }
      else if (id === "new") { resetLookup(); onEntryModeChange(true); onTextChange(""); onChange(null); }
    }} options={addressOptions} tone="brand" compact className="h-10 w-full min-w-0 [&>span:first-child]:min-w-0 [&>span:first-child]:truncate" menuClassName="max-w-[calc(100vw-48px)] [&_[role=option]]:h-auto [&_[role=option]]:min-h-9 [&_[role=option]]:py-2 [&_[role=option]_span]:whitespace-normal" />}
    {busy && <p role="status" className="text-xs text-[#808080]">Loading address…</p>}
    {error && <p role="alert" className="text-xs text-[#C83532]">{error}</p>}
    <label className="block"><span className="mb-1 block font-medium">Pickup contact name*</span><input aria-label="Pickup contact name" autoComplete="name" value={contact.contact_name} onChange={event => updateContact("contact_name", event.target.value)} disabled={disabled} className={salesInput} /></label>
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="min-w-0"><label htmlFor="pickup-phone" className="mb-1 block font-medium">Pickup phone*</label>
        <PhoneInput
          country={phoneCountry}
          value={contact.phone_number}
          enableSearch
          autocompleteSearch
          enableLongNumbers
          countryCodeEditable={false}
          preferredCountries={["ng", "gb", "us"]}
          searchPlaceholder="Search country or code..."
          placeholder="Enter phone number"
          disabled={disabled}
          containerClass="invite-phone-input"
          inputStyle={{ height: 40, borderRadius: 10 }}
          buttonStyle={{ borderRadius: "10px 0 0 10px" }}
          inputProps={{ id: "pickup-phone", name: "pickup-phone", "aria-label": "Pickup phone", required: true, "aria-required": true, autoComplete: "tel" }}
          onChange={(phone, country) => {
            const selectedCountry = country as PhoneCountryData;
            if (selectedCountry.countryCode) setPhoneCountry(selectedCountry.countryCode);
            updateContact("phone_number", phoneInputToInternational(phone, selectedCountry.countryCode ? selectedCountry : undefined));
          }}
        />
        <p className="mt-1 text-xs text-[#808080]">Choose the phone's country code.</p>
      </div>
      <label className="block"><span className="mb-1 block font-medium">Pickup email*</span><input aria-label="Pickup email" required aria-required="true" type="email" autoComplete="email" value={contact.email} onChange={event => updateContact("email", event.target.value)} disabled={disabled} className={salesInput} /></label>
    </div>
  </div>;
}

/*
 * Full pickup-address dialog temporarily commented out at the user's request.
 * The active input now obtains the structured pickup address through Google suggestions.

import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ListingPickupAddress as PickupAddress } from "@/types/listings";
import { DesignIcon } from "./DesignIcon";
import { salesButton, salesInput, salesOutlineButton } from "./SalesPrimitives";

export function ListingPickupAddress({ value, onChange, disabled }: { value: PickupAddress | null; onChange: (value: PickupAddress | null) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const edit = () => {
    setFields(Object.fromEntries(["contact_name", "address1", "city", "country_code", "latitude", "longitude", "phone_number", "email"].map(key => [key, String(value?.[key] ?? (key === "city" ? value?.city_name ?? "" : ""))])));
    setError(""); setOpen(true);
  };
  const save = () => {
    if (!["contact_name", "address1", "city", "country_code", "latitude", "longitude"].every(key => fields[key]?.trim())) { setError("Complete the pickup address and coordinates."); return; }
    const latitude = Number(fields.latitude), longitude = Number(fields.longitude);
    if (!/^[A-Za-z]{2}$/.test(fields.country_code.trim()) || !Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) { setError("Enter a two-letter country code and valid pickup coordinates."); return; }
    if (fields.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim())) { setError("Enter a valid email address."); return; }
    const city = fields.city.trim(), country = fields.country_code.trim().toUpperCase(), street = fields.address1.trim();
    const changed = street !== value?.address1 || city !== (value?.city || value?.city_name) || country !== value?.country_code;
    onChange({ ...value, contact_name: fields.contact_name.trim(), address1: street, city, city_name: city, country_code: country, latitude, longitude, formatted_address: changed ? null : value?.formatted_address ?? null, phone_number: fields.phone_number?.trim() || null, email: fields.email?.trim() || null }); setOpen(false);
  };
  return <>
    <button type="button" disabled={disabled} aria-label="Pick address" onClick={edit} className={`${salesInput} flex items-center justify-between text-left`}><span className={value ? "truncate text-[#111810]" : "text-[#868C98]"}>{value ? [value.address1, value.city || value.city_name, value.country_code].filter(Boolean).join(", ") : "Enter pickup address"}</span><DesignIcon name="chevron" size={20} /></button>
    <Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-50 bg-black/25" /><Dialog.Content className="INT400 fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-[550px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[#E4E4E4] bg-white p-6 text-[14px] leading-5 text-[#111810]">
      <Dialog.Title className="text-[16px] font-medium">Pickup address</Dialog.Title><Dialog.Description className="mt-2 text-[#808080]">Enter the location where the courier will collect this product.</Dialog.Description>
      <div className="mt-5 grid grid-cols-2 gap-4">{[{ key: "contact_name", label: "Contact name", full: true }, { key: "address1", label: "Street address", full: true }, { key: "city", label: "City" }, { key: "country_code", label: "Country code", placeholder: "e.g. NG" }, { key: "latitude", label: "Latitude", number: true }, { key: "longitude", label: "Longitude", number: true }, { key: "phone_number", label: "Phone number (optional)", full: true }, { key: "email", label: "Email (optional)", full: true }].map(field => <label key={field.key} className={field.full ? "col-span-2" : ""}><span className="mb-1 block font-medium">{field.label}</span><input value={fields[field.key] || ""} onChange={event => setFields(previous => ({ ...previous, [field.key]: event.target.value }))} placeholder={field.placeholder} inputMode={field.number ? "decimal" : undefined} className={salesInput} /></label>)}</div>
      {error && <p role="alert" className="mt-4 text-[#C83532]">{error}</p>}
      <div className="mt-6 flex flex-wrap justify-between gap-3"><button type="button" onClick={() => { onChange(null); setOpen(false); }} className={salesOutlineButton}>Clear address</button><button type="button" onClick={save} className={salesButton}>Save address</button></div>
      <Dialog.Close aria-label="Close pickup address" className="absolute right-5 top-5"><DesignIcon name="packaging-close" size={24} /></Dialog.Close>
    </Dialog.Content></Dialog.Portal></Dialog.Root>
  </>;
}
*/
