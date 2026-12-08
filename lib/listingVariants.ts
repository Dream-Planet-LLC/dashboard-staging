import { ListingVariant } from "@/types/listings";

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
