import axios from "axios";
import authenticatedAxios from "./authenticatedApi";
import { CatalogError, CatalogPage, numericId } from "./catalogApi";
import { PackageDimensions, ShippingPackage } from "@/types/shippingPackages";
import { isFulfillablePackage } from "./packagingPresets";

type PackageDto = { id: number; name: string; type: string; description: string | null; images?: string[] | null; size_unit: string; weight_unit: string; provider?: string; length: number | string; width: number | string; height: number | string; weight: number | string; [key: string]: unknown };
type Envelope<T> = { error: boolean; message: string; data: T };
async function post<T>(route: string, body: object, signal?: AbortSignal): Promise<T> {
  const base = process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/+$/, "");
  if (!base) throw new CatalogError("The API URL is not configured.");
  try {
    const result = await authenticatedAxios.post<Envelope<T>>(`${base}/${route}`, body, { signal });
    if (result.data.error) throw new CatalogError(result.data.message || "Unable to save packaging.", result.status);
    if (!result.data.data) throw new CatalogError("The server returned incomplete packaging data.");
    return result.data.data;
  } catch (error) {
    if (axios.isCancel(error)) throw error;
    if (axios.isAxiosError<{ message?: string }>(error)) throw new CatalogError(error.response?.data?.message || "Unable to reach the server. Please try again.", error.response?.status);
    throw error;
  }
}
function mapPackage(dto: PackageDto): ShippingPackage {
  return { ...dto, id: numericId(String(dto.id)), images: dto.images ?? [], length: Number(dto.length), width: Number(dto.width), height: Number(dto.height), weight: Number(dto.weight) };
}
export const packageSummary = (item: PackageDimensions & { size_unit?: string; weight_unit?: string }) => `${item.length} × ${item.width} × ${item.height} ${item.size_unit || "cm"} · ${item.weight} ${item.weight_unit || "kg"}`;
export const shippingPackagesApi = {
  async all(signal?: AbortSignal) {
    const rows: ShippingPackage[] = [];
    for (let page = 1; ; page++) {
      const result = await post<{ packages: CatalogPage<PackageDto> }>("order/packages/get-all", { page, perPage: 20, provider: "terminal_africa" }, signal);
      if (!result.packages || !Array.isArray(result.packages.docs)) throw new CatalogError("The server returned incomplete packaging data.");
      rows.push(...result.packages.docs.map(mapPackage));
      if (!result.packages.hasNextPage) return rows;
    }
  },
  async create(dimensions: PackageDimensions, details?: { name: string; type: string; description?: string }) {
    if (Object.values(dimensions).some(value => !Number.isFinite(value) || value <= 0)) throw new CatalogError("Enter positive dimensions and weight.", 400);
    if (details && (!details.name.trim() || !details.type.trim())) throw new CatalogError("Enter a package name and type.", 400);
    const body = { provider: "terminal_africa", name: details?.name.trim() || `Custom package (${packageSummary(dimensions)})`, type: details?.type.trim() || "box", ...dimensions, size_unit: "cm", weight_unit: "kg", ...(details?.description ? { description: details.description } : {}) };
    const result = await post<{ package: PackageDto }>("order/packages/create", body);
    if (!result.package) throw new CatalogError("The packaging save could not be confirmed.");
    const saved = mapPackage(result.package);
    if (!isFulfillablePackage(saved)) throw new CatalogError("The package was saved without complete provider configuration. Check saved packaging before retrying.");
    return saved;
  },
};
