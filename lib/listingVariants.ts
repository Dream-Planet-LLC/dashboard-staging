import { ListingVariant } from "@/types/listings";

export function listingAmount(value: string) {
  return /^\d+(\.\d{1,2})?$/.test(value) && Number(value) <= 9999999999.99 ? Number(value) : null;
}

export function listingQuantity(value: string) {
  return /^\d+$/.test(value) && Number(value) <= 2147483647 ? Number(value) : null;
}

export function applyListingAmount(variants: ListingVariant[], amount: number) {
  return variants.map(item => ({ ...item, price: amount, priceOverride: null }));
}

export function applyListingQuantity(variants: ListingVariant[], quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 2147483647) throw new Error("Enter a whole quantity from 0 to 2147483647.");
  if (variants.some(item => quantity < item.reserved)) throw new Error("Quantity cannot be lower than the reserved stock of any variant.");
  return variants.map(item => ({ ...item, stock: quantity }));
}

export function pendingVariantCombinations(colors: string[], sizes: string[], variants: ListingVariant[]) {
  if (!colors.length && !sizes.length) return [];
  const existing = new Set(variants.map(item => `${item.color.toLowerCase()}:${item.size.trim().toLowerCase()}`));
  const added = new Set<string>();
  return (sizes.length ? sizes : [""]).flatMap(size => (colors.length ? colors : [""]).flatMap(color => {
    const key = `${color.toLowerCase()}:${size.trim().toLowerCase()}`;
    if (existing.has(key) || added.has(key)) return [];
    added.add(key);
    return [{ color, size }];
  }));
}

export function generateListingVariants({ colors, previousColors, sizes, variants, generatedIds, amount, quantity, packageId, colorName, createId = () => crypto.randomUUID() }: {
  colors: string[]; sizes: string[]; variants: ListingVariant[]; generatedIds: Set<string>;
  previousColors?: string[];
  amount: number; quantity: number; packageId: number | null; colorName: (color: string) => string;
  createId?: () => string;
}) {
  const selectedColors = new Set(colors.map(color => color.toLowerCase()));
  const removedColors = new Set((previousColors || []).map(color => color.toLowerCase()).filter(color => !selectedColors.has(color)));
  if (variants.some(item => removedColors.has(item.color.toLowerCase()) && item.reserved > 0)) throw new Error("A color with reserved stock cannot be removed.");
  const next = variants.filter(item => !removedColors.has(item.color.toLowerCase()));
  const generated = new Set(Array.from(generatedIds).filter(id => next.some(item => item.id === id)));
  // The color picker must not replace deselected colors with size-only rows.
  if (previousColors && !colors.length) return { variants: next, generatedIds: generated };
  const key = (color: string, size: string) => `${color.toLowerCase()}:${size.trim().toLowerCase()}`;
  // Upgrade only automatically generated, unsaved single-axis placeholders.
  for (const item of variants) {
    if (!generated.has(item.id)) continue;
    const candidates = !item.size && item.color && sizes.length && colors.some(color => color.toLowerCase() === item.color.toLowerCase())
      ? sizes.map(size => ({ color: item.color, size }))
      : !item.color && item.size && colors.length && sizes.some(size => size.toLowerCase() === item.size.toLowerCase())
        ? colors.map(color => ({ color, size: item.size })) : [];
    if (!candidates.length) continue;
    const missing = candidates.find(candidate => !next.some(row => row.id !== item.id && key(row.color, row.size) === key(candidate.color, candidate.size)));
    const index = next.findIndex(row => row.id === item.id);
    if (missing) next[index] = { ...item, ...missing, colorName: colorName(missing.color) };
    else { next.splice(index, 1); generated.delete(item.id); }
  }
  for (const combination of pendingVariantCombinations(colors, sizes, next)) {
    const id = createId();
    next.push({ id, ...combination, colorName: combination.color ? colorName(combination.color) : null, price: amount, priceOverride: null, stock: quantity, reserved: 0, ...(packageId != null ? { packageId } : {}) });
    generated.add(id);
  }
  return { variants: next, generatedIds: generated };
}
