import { ListingPickupAddress } from "@/types/listings";

type AddressComponent = { longText: string; shortText: string; types: string[] };
export type GooglePlace = { formattedAddress?: string; addressComponents?: AddressComponent[]; location?: { lat(): number; lng(): number }; fetchFields(options: { fields: string[] }): Promise<unknown> };
export type AddressPrediction = { text: { toString(): string }; toPlace(): GooglePlace };
type PlacesLibrary = { AutocompleteSessionToken: new () => object; AutocompleteSuggestion: { fetchAutocompleteSuggestions(options: { input: string; sessionToken: object }): Promise<{ suggestions: { placePrediction?: AddressPrediction }[] }> } };
type MapsWindow = Window & { __dreamplanetPlacesLoaded?: () => void; google?: { maps?: { importLibrary(name: string): Promise<PlacesLibrary> } } };
let loading: Promise<PlacesLibrary> | undefined;
export function loadGooglePlaces(): Promise<PlacesLibrary> {
  if (loading) return loading;
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!apiKey) return Promise.reject(new Error("Address suggestions are not configured. Contact your administrator."));
  loading = new Promise<void>((resolve, reject) => {
    const mapsWindow = window as MapsWindow;
    if (mapsWindow.google?.maps?.importLibrary) { resolve(); return; }
    const script = document.createElement("script");
    const timeout = setTimeout(() => { script.remove(); delete mapsWindow.__dreamplanetPlacesLoaded; reject(new Error("Google address suggestions timed out. Try again.")); }, 15000);
    mapsWindow.__dreamplanetPlacesLoaded = () => { clearTimeout(timeout); delete mapsWindow.__dreamplanetPlacesLoaded; resolve(); };
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly&libraries=places&loading=async&callback=__dreamplanetPlacesLoaded`;
    script.async = true;
    script.onerror = () => { clearTimeout(timeout); delete mapsWindow.__dreamplanetPlacesLoaded; script.remove(); reject(new Error("Google address suggestions could not load. Check your connection and try again.")); };
    document.head.appendChild(script);
  }).then(() => {
    const maps = (window as MapsWindow).google?.maps;
    if (!maps) throw new Error("Google address suggestions are unavailable.");
    return maps.importLibrary("places");
  }).catch(error => { loading = undefined; throw error; });
  return loading;
}
export function pickupFromGoogle(place: GooglePlace, contact: Pick<ListingPickupAddress, "contact_name" | "phone_number" | "email">): ListingPickupAddress {
  const components = place.addressComponents || [];
  const component = (type: string, short = false) => { const value = components.find(item => item.types.includes(type)); return value ? short ? value.shortText : value.longText : ""; };
  const city = component("locality") || component("postal_town") || component("administrative_area_level_2") || component("sublocality_level_1");
  const country = component("country", true).toUpperCase();
  const latitude = place.location?.lat(), longitude = place.location?.lng();
  const street = [component("street_number"), component("route")].filter(Boolean).join(" ") || place.formattedAddress;
  if (!street || !city || !/^[A-Z]{2}$/.test(country) || latitude == null || longitude == null || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) throw new Error("Google did not return a complete street address, city and coordinates. Select a more specific address.");
  return { ...contact, address1: street, city, city_name: city, country_code: country, latitude, longitude, formatted_address: place.formattedAddress || street,
    ...(component("administrative_area_level_1") ? { state_name: component("administrative_area_level_1"), state_code: component("administrative_area_level_1", true) } : {}),
    ...(component("postal_code") ? { zip_code: component("postal_code") } : {}) };
}
