import { ListingPickupAddress } from "@/types/listings";

export function normalizePickupPhone(phone?: string | null) {
  return (phone || "").trim().replace(/[\s().-]/g, "");
}

export function phoneInputToInternational(phone: string, country?: { countryCode: string; dialCode: string }) {
  let digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  // The existing selector includes the dial code. Nigeria's local trunk zero is omitted internationally.
  if (country?.countryCode === "ng" && digits.startsWith(country.dialCode + "0")) {
    digits = country.dialCode + digits.slice(country.dialCode.length + 1);
  }
  return "+" + digits;
}

export function pickupContactError(contact: Pick<ListingPickupAddress, "phone_number" | "email">) {
  const phone = normalizePickupPhone(contact.phone_number);
  if (!phone) return "Enter the pickup phone number.";
  if (!/^\+[1-9]\d{6,14}$/.test(phone)) return "Enter the pickup phone number in international format, e.g. +2348012345678.";
  const email = contact.email?.trim() || "";
  if (!email) return "Enter the pickup email address.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid pickup email address.";
  return "";
}
