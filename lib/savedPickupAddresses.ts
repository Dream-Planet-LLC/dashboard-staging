import { CatalogError, catalogApi } from "./catalogApi";
import { normalizePickupPhone, pickupContactError } from "./listingPickupContact";
import { Listing, ListingPickupAddress } from "@/types/listings";

export type SavedPickupAddress = { id: string; address: ListingPickupAddress; label: string };

export function validSavedPickupAddress(value: unknown): ListingPickupAddress | null {
  if (!value || typeof value !== "object") return null;
  const address = value as Record<string, unknown>;
  const text = (key: string) => typeof address[key] === "string" ? (address[key] as string).trim() : "";
  const city = text("city") || text("city_name"), country = text("country_code").toUpperCase();
  const coordinate = (key: string) => typeof address[key] === "number" || typeof address[key] === "string" && (address[key] as string).trim() !== "" ? Number(address[key]) : NaN;
  const latitude = coordinate("latitude"), longitude = coordinate("longitude");
  const contact = { phone_number: normalizePickupPhone(text("phone_number")), email: text("email").toLowerCase() };
  if (!text("contact_name") || !text("address1") || !city || !/^[A-Z]{2}$/.test(country) || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || pickupContactError(contact)) return null;
  return { ...address, contact_name: text("contact_name"), address1: text("address1"), city, city_name: city, country_code: country, latitude, longitude, ...contact };
}

export function pickupAddressKey(address: ListingPickupAddress) {
  return JSON.stringify([address.address1, address.address2 || "", address.city || address.city_name, address.country_code, address.latitude, address.longitude, address.contact_name, normalizePickupPhone(address.phone_number), address.email || ""].map(value => typeof value === "string" ? value.trim().toLowerCase() : value));
}

export function pickupAddressLabel(address: ListingPickupAddress) {
  return address.formatted_address || [address.address1, address.address2, address.city || address.city_name, address.country_code].filter(Boolean).join(", ");
}

export function savedPickupOptions(listings: Pick<Listing, "id" | "createdAt" | "pickupAddress">[]): SavedPickupAddress[] {
  const seen = new Set<string>();
  return [...listings].sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0) || Number(b.id) - Number(a.id)).flatMap(listing => {
    const address = validSavedPickupAddress(listing.pickupAddress);
    if (!address) return [];
    const key = pickupAddressKey(address);
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ id: listing.id, address, label: `${pickupAddressLabel(address)} · ${address.contact_name}` }];
  });
}

export async function loadSavedPickupAddresses(signal?: AbortSignal) {
  const listings: Listing[] = [];
  for (let page = 1; ; page++) {
    const result = await catalogApi.listings({ page, perPage: 100 }, signal);
    listings.push(...result.docs);
    if (!result.hasNextPage) break;
  }
  // Some list responses omit the address. Limit detail reads to four at a time.
  let index = 0;
  await Promise.all(Array.from({ length: Math.min(4, listings.length) }, async () => {
    while (index < listings.length) {
      const position = index++, listing = listings[position];
      if (listing.pickupAddress !== undefined) continue;
      try { listings[position] = await catalogApi.listing(listing.id, signal); }
      catch (error) { if (!(error instanceof CatalogError) || error.status !== 404) throw error; }
    }
  }));
  return savedPickupOptions(listings);
}
