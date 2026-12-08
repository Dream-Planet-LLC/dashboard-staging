import axios from "axios";
import authenticatedAxios from "./authenticatedApi";
import { Category, CategoryDraft } from "@/types/categories";
import { Listing, ListingCategory, ListingMedia, ListingStatus, ListingVariant, ListingPickupAddress } from "@/types/listings";

type WireStatus = "draft" | "published" | "archived";
type Actor = { id: number; name?: string; first_name?: string; last_name?: string; email?: string };
type CategoryDto = { id: number; name: string; image_url: string; status: "published" | "archived"; created_by: number | null; createdAt: string; updatedAt: string; listings_count: number };
type ImageDto = { url: string; is_primary: boolean; file_name?: string; mime_type?: string; size_bytes?: number; width?: number; height?: number; metadata?: Record<string, unknown> };
type VariantDto = { id: string; color_name: string | null; color_hex: string | null; size: string | null; price_override: number | null; effective_price: number | null; on_hand_units: number; reserved_units: number; available_units: number; package_id?: number | null };
type ListingDto = { id: number; name: string | null; description?: string | null; base_price: number | null; status: WireStatus; created_by: number | null; creator?: Actor | null; createdAt: string; categories: Pick<CategoryDto, "id" | "name" | "image_url" | "status">[]; images?: ImageDto[]; primary_image: string | null; total_on_hand_units: number; total_available_units: number; total_variants: number; total_colors: number; price_min: number | null; price_max: number | null; total_units_sold: number; total_revenue: number; pickup_address?: ListingPickupAddress | null; production_min_days?: number | null; production_max_days?: number | null };
export type ActivityDto = { id: number; event_type: string; actor_id: number | null; actor: Actor | null; createdAt: string; changes: Record<string, unknown> };
export type CatalogPage<T> = { docs: T[]; totalDocs: number; page: number; limit: number; totalPages: number; hasPrevPage: boolean; hasNextPage: boolean; category_options?: ListingCategory[] };
type PageDto<T> = Omit<CatalogPage<T>, "category_options"> & { category_options?: Pick<CategoryDto, "id" | "name" | "image_url" | "status">[] };
type Envelope<T> = { error: boolean; message: string; response: T; code?: string; errors?: { path: string; msg: string }[]; missing_fields?: string[] };
export type ListingFilters = { page?: number; perPage?: number; searchString?: string; status?: ListingStatus | "all"; categoryId?: string };
export type ListingSave = { id?: string; name: string; description: string; basePrice: number | null; categoryIds: string[]; media: ListingMedia[]; variants: ListingVariant[]; deletedVariantIds: string[]; status: ListingStatus; pickupAddress?: ListingPickupAddress | null; productionMinDays?: number | null; productionMaxDays?: number | null };

export type CatalogRequestDiagnostic = { method: "POST"; url: string; status?: number; occurred_at: string; request_id?: string; payload: unknown; response: { message: string; code?: string; errors?: { path: string; msg: string }[]; missing_fields?: string[] } };
export class CatalogError extends Error {
  constructor(message: string, public status?: number, public fields: Record<string, string> = {}, public missingFields: string[] = [], public diagnostic?: CatalogRequestDiagnostic) { super(message); }
}
function redactCredentials(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactCredentials);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, /authorization|token|password|secret|api.?key|cookie/i.test(key) ? "[redacted]" : redactCredentials(item)]));
  return value;
}
function requestDiagnostic(url: string, body: object, status: number | undefined, data?: Partial<Envelope<unknown>>, requestId?: string): CatalogRequestDiagnostic {
  const safeUrl = new URL(url); safeUrl.username = ""; safeUrl.password = ""; safeUrl.search = ""; safeUrl.hash = "";
  return { method: "POST", url: safeUrl.toString(), status, occurred_at: new Date().toISOString(), ...(requestId ? { request_id: requestId } : {}), payload: redactCredentials(body), response: { message: data?.message || "No response body received.", ...(data?.code ? { code: data.code } : {}), ...(data?.errors ? { errors: data.errors } : {}), ...(data?.missing_fields ? { missing_fields: data.missing_fields } : {}) } };
}
export const catalogErrorMessage = (error: unknown) => error instanceof Error ? error.message : "Unable to complete this request. Please try again.";

export function numericId(id: string) {
  const value = Number(id);
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(value) || value < 1 || value > 2147483647) throw new CatalogError("This record has an invalid ID.", 400);
  return value;
}
export const toWireStatus = (status: ListingStatus | "all"): WireStatus | "all" => status === "ACTIVE" ? "published" : status === "DRAFT" ? "draft" : status === "ARCHIVED" ? "archived" : "all";
const fromWireStatus = (status: WireStatus): ListingStatus => status === "published" ? "ACTIVE" : status === "draft" ? "DRAFT" : "ARCHIVED";
export const actorLabel = (actor?: Actor | null, id?: number | null) => actor?.name || [actor?.first_name, actor?.last_name].filter(Boolean).join(" ") || actor?.email || (id ? `Admin #${id}` : "Deleted admin");
const mapOption = (dto: Pick<CategoryDto, "id" | "name" | "image_url" | "status">): ListingCategory => ({ id: String(dto.id), name: dto.name, imageUrl: dto.image_url, status: dto.status === "published" ? "PUBLISHED" : "ARCHIVED" });
export const mapCategory = (dto: CategoryDto): Category => ({ id: String(dto.id), name: dto.name, picture: { url: dto.image_url, name: dto.name, type: "image/jpeg" }, status: dto.status === "published" ? "PUBLISHED" : "ARCHIVED", createdBy: actorLabel(null, dto.created_by), createdAt: dto.createdAt, updatedAt: dto.updatedAt, productCount: dto.listings_count, productTabCount: dto.listings_count, productIds: [], activity: [] });
export const mapVariant = (dto: VariantDto): ListingVariant => ({ id: dto.id, size: dto.size ?? "", color: dto.color_hex ?? "", colorName: dto.color_name, price: dto.effective_price ?? 0, priceOverride: dto.price_override, stock: dto.on_hand_units, reserved: dto.reserved_units, ...(dto.package_id !== undefined ? { packageId: dto.package_id } : {}) });
export const mapListing = (dto: ListingDto): Listing => ({
  id: String(dto.id), name: dto.name ?? "", description: dto.description ?? "", category: dto.categories.map(item => item.name).join(", ") || "Uncategorized", categories: dto.categories.map(mapOption),
  price: dto.base_price ?? dto.price_min ?? 0, basePrice: dto.base_price, priceMin: dto.price_min, priceMax: dto.price_max, stock: dto.total_on_hand_units, availableUnits: dto.total_available_units,
  status: fromWireStatus(dto.status), createdAt: dto.createdAt, createdBy: actorLabel(dto.creator, dto.created_by), totalVariants: dto.total_variants, totalColors: dto.total_colors, unitsSold: dto.total_units_sold, revenue: dto.total_revenue,
  media: dto.images ? [...dto.images].sort((a, b) => Number(b.is_primary) - Number(a.is_primary)).map(item => ({ url: item.url, name: item.file_name || "Product image", type: item.mime_type || "image/jpeg", sizeBytes: item.size_bytes, width: item.width, height: item.height, metadata: item.metadata })) : dto.primary_image ? [{ url: dto.primary_image, name: "Product image", type: "image/jpeg" }] : [], variants: [], activity: [],
  pickupAddress: dto.pickup_address, productionMinDays: dto.production_min_days, productionMaxDays: dto.production_max_days,
});

async function post<T>(route: string, body: object, signal?: AbortSignal): Promise<T> {
  const base = process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/+$/, "");
  if (!base) throw new CatalogError("The API URL is not configured.");
  try {
    const result = await authenticatedAxios.post<Envelope<T>>(`${base}/${route}`, body, { signal });
    if (result.data.error) throw new CatalogError(result.data.message, result.status, Object.fromEntries((result.data.errors || []).map(item => [item.path, item.msg])), result.data.missing_fields || [], requestDiagnostic(`${base}/${route}`, body, result.status, result.data));
    return result.data.response;
  } catch (error) {
    if (axios.isCancel(error)) throw error;
    if (!axios.isAxiosError<Envelope<T>>(error)) throw error;
    const data = error.response?.data;
    const fields = Object.fromEntries((data?.errors ?? []).map(item => [item.path, item.msg]));
    const missing = data?.missing_fields ?? [];
    const message = data?.message || "Unable to reach the server. Please try again.";
    const requestId = error.response?.headers["rndr-id"] || error.response?.headers["x-request-id"] || error.response?.headers["cf-ray"];
    throw new CatalogError(missing.length ? `${message} Missing: ${missing.join(", ")}.` : message, error.response?.status, fields, missing, requestDiagnostic(`${base}/${route}`, body, error.response?.status, data, typeof requestId === "string" ? requestId : undefined));
  }
}
function mapPage<T, U>(page: PageDto<T>, mapper: (dto: T) => U): CatalogPage<U> {
  const { category_options, docs, ...metadata } = page;
  return { ...metadata, docs: docs.map(mapper), ...(category_options ? { category_options: category_options.map(mapOption) } : {}) };
}
export const catalogApi = {
  async categories(body: { page?: number; perPage?: number; searchString?: string; status?: "all" | "published" | "archived" } = {}, signal?: AbortSignal) { return mapPage(await post<PageDto<CategoryDto>>("categories/admin/get-all", body, signal), mapCategory); },
  async category(id: string, signal?: AbortSignal) { return mapCategory(await post<CategoryDto>("categories/admin/get-by-id", { id: numericId(id) }, signal)); },
  async saveCategory(draft: CategoryDraft, id?: string) {
    const body = { name: draft.name.trim(), image_url: draft.picture?.url, ...(draft.status ? { status: draft.status.toLowerCase() } : {}) };
    return mapCategory(await post<CategoryDto>(`categories/admin/${id ? "update" : "create"}`, { ...body, ...(id ? { id: numericId(id) } : {}) }));
  },
  async categoryStatus(id: string, status: Category["status"]) { return mapCategory(await post<CategoryDto>("categories/admin/update", { id: numericId(id), status: status.toLowerCase() })); },
  async deleteCategory(id: string) { await post("categories/admin/delete", { id: numericId(id) }); },
  async listings(filters: ListingFilters = {}, signal?: AbortSignal) {
    const { categoryId, status, ...rest } = filters;
    return mapPage(await post<PageDto<ListingDto>>("listings/admin/get-all", { ...rest, ...(categoryId ? { category_id: numericId(categoryId) } : {}), ...(status ? { status: toWireStatus(status) } : {}) }, signal), mapListing);
  },
  async categoryListings(id: string, filters: ListingFilters = {}, signal?: AbortSignal) {
    const { status, categoryId: _categoryId, ...rest } = filters;
    return mapPage(await post<PageDto<ListingDto>>("categories/admin/get-listings", { ...rest, category_id: numericId(id), ...(status ? { status: toWireStatus(status) } : {}) }, signal), mapListing);
  },
  async listing(id: string, signal?: AbortSignal) { return mapListing(await post<ListingDto>("listings/admin/get-by-id", { id: numericId(id) }, signal)); },
  async inventory(id: string, signal?: AbortSignal) {
    const dto = await post<{ variants: VariantDto[] }>("listings/admin/get-inventory", { id: numericId(id) }, signal);
    return dto.variants.map(mapVariant);
  },
  async variant(id: string, signal?: AbortSignal) { return mapVariant(await post<VariantDto>("listings/admin/get-variant-by-id", { id }, signal)); },
  async activity(id: string, page = 1, signal?: AbortSignal) { return post<CatalogPage<ActivityDto>>("listings/admin/get-activity", { id: numericId(id), page, perPage: 20 }, signal); },
  async saveListing(save: ListingSave) { return mapListing(await post<ListingDto>(`listings/admin/${save.id ? "update" : "create"}`, listingBody(save))); },
  async listingStatus(id: string, status: ListingStatus) { return mapListing(await post<ListingDto>("listings/admin/update", { id: numericId(id), status: toWireStatus(status) })); },
  async assignCategories(id: string, categoryIds: string[]) { return mapListing(await post<ListingDto>("listings/admin/update", { id: numericId(id), category_ids: categoryIds.map(numericId) })); },
  async deleteListing(id: string) { await post("listings/admin/delete", { id: numericId(id) }); },
};

export function listingBody(save: ListingSave) {
  return {
    ...(save.id ? { id: numericId(save.id), deleted_variant_ids: save.deletedVariantIds } : {}), name: save.name.trim() || null, description: save.description.trim() || null, base_price: save.basePrice,
    category_ids: save.categoryIds.map(numericId), status: toWireStatus(save.status),
    ...(save.pickupAddress !== undefined ? { pickup_address: save.pickupAddress } : {}),
    ...(save.productionMinDays !== undefined ? { production_min_days: save.productionMinDays } : {}),
    ...(save.productionMaxDays !== undefined ? { production_max_days: save.productionMaxDays } : {}),
    images: save.media.map((item, index) => ({ url: item.url, is_primary: index === 0, file_name: item.name, mime_type: item.type, ...(item.sizeBytes !== undefined ? { size_bytes: item.sizeBytes } : {}), ...(item.width !== undefined ? { width: item.width } : {}), ...(item.height !== undefined ? { height: item.height } : {}), ...(item.metadata !== undefined ? { metadata: item.metadata } : {}) })),
    variants: save.variants.map(item => ({ id: item.id, color_name: item.color ? item.colorName || item.color : null, color_hex: item.color || null, size: item.size || null, price_override: item.priceOverride ?? null, on_hand_units: item.stock, ...(item.packageId !== undefined ? { package_id: item.packageId === null ? null : numericId(String(item.packageId)) } : {}) })),
  };
}

export async function allCategoryListings(id: string, signal?: AbortSignal) {
  const rows: Listing[] = [];
  for (let page = 1; ; page++) { const result = await catalogApi.categoryListings(id, { page, perPage: 100 }, signal); rows.push(...result.docs); if (!result.hasNextPage) return rows; }
}
export async function allCategoryOptions(signal?: AbortSignal) {
  const rows: ListingCategory[] = [];
  for (let page = 1; ; page++) { const result = await catalogApi.categories({ page, perPage: 100 }, signal); rows.push(...result.docs.map(item => ({ id: item.id, name: item.name, imageUrl: item.picture?.url || "", status: item.status }))); if (!result.hasNextPage) return rows; }
}

export async function uploadCatalogImage(file: File): Promise<ListingMedia> {
  const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const preset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;
  if (!cloud || !preset) throw new CatalogError("Image upload is not configured.");
  const body = new FormData(); body.append("file", file); body.append("upload_preset", preset);
  const result = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/upload`, { method: "POST", body });
  const dto = await result.json() as { secure_url?: string; width?: number; height?: number; bytes?: number; error?: { message?: string } };
  if (!result.ok || !dto.secure_url || !/^https?:\/\//.test(dto.secure_url)) throw new CatalogError(dto.error?.message || "The image could not be uploaded.");
  return { url: dto.secure_url, name: file.name, type: file.type, sizeBytes: dto.bytes ?? file.size, width: dto.width, height: dto.height };
}
