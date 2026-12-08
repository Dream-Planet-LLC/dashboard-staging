import { PackagingPreset } from "@/constants/packaging";
import { ShippingPackage } from "@/types/shippingPackages";

const close = (a: number, b: number) => Number.isFinite(a) && Math.abs(a - b) < 0.005;
const normalize = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
export const isFulfillablePackage = (item: ShippingPackage) => item.provider === "terminal_africa" && typeof item.provider_package_id === "string" && !!item.provider_package_id.trim() && typeof item.provider_package_code === "string" && !!item.provider_package_code.trim() && item.size_unit?.toLowerCase() === "cm" && item.weight_unit?.toLowerCase() === "kg" && [item.length, item.width, item.height, item.weight].every(number => Number.isFinite(number) && number > 0);
export function matchesPackagingPreset(item: ShippingPackage, preset: PackagingPreset) {
  if (!isFulfillablePackage(item)) return false;
  if (item.size_unit?.toLowerCase() !== "cm" || item.weight_unit?.toLowerCase() !== "kg" || !Number.isFinite(item.weight) || item.weight <= 0 || !Number.isFinite(item.height) || item.height <= 0) return false;
  if (/^custom[\s_-]*package\b/i.test(item.name)) return false;
  const type = item.type?.toLowerCase() || "";
  const named = normalize(item.name) === normalize(preset.name) || preset.type === "envelope" && /envelop/i.test(item.name);
  if ((preset.key === "10kg" || preset.key === "25kg") && !named && !close(item.weight, preset.key === "10kg" ? 10 : 25)) return false;
  const sameType = type === preset.type || preset.type === "envelope" && /envelop/.test(type);
  const dimensionsMatch = close(item.length, preset.length) && close(item.width, preset.width) || close(item.length, preset.width) && close(item.width, preset.length);
  return (named || sameType) && dimensionsMatch && (preset.height === undefined || close(item.height, preset.height));
}
export function resolvePackagingPreset(items: ShippingPackage[], preset: PackagingPreset, selectedId?: number | null) {
  const matches = items.filter(item => matchesPackagingPreset(item, preset));
  return matches.find(item => item.id === selectedId) || matches.find(item => normalize(item.name) === normalize(preset.name)) || matches[0];
}
export const savedPackageLabel = (item: ShippingPackage) => /^custom package\b/i.test(item.name) && item.type.toLowerCase() === "box" ? `${item.weight}${item.weight_unit} box` : item.name;
