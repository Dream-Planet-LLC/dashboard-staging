const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const { createCatalogServer } = require("./support/catalog-server.cjs");
const root = path.join(__dirname, "..");
const tokens = new Map();
const redirects = [];
global.localStorage = { getItem: key => tokens.get(key) || null, removeItem: key => tokens.delete(key) };
global.window = { location: { pathname: "/listings", replace: url => redirects.push(url) } };
const dispatched = [];
function loadTs(file, overrides = {}) {
  const module = { exports: {} };
  const compiled = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
  new Function("require", "module", "exports", compiled)(name => Object.hasOwn(overrides, name) ? overrides[name] : require(name), module, module.exports);
  return module.exports;
}
const authenticated = loadTs("lib/authenticatedApi.ts", { "@/redux/slices/adminslice": { clearUser: () => ({ type: "clear" }) }, "@/redux/store": { store: { dispatch: action => dispatched.push(action) }, persistor: { flush: async () => {} } } });
const catalog = loadTs("lib/catalogApi.ts", { "./authenticatedApi": authenticated });
const { catalogApi, listingBody, CatalogError, allCategoryListings, allCategoryOptions, uploadCatalogImage } = catalog;
const packagingHelpers = loadTs("lib/packagingPresets.ts");
const { shippingPackagesApi } = loadTs("lib/shippingPackagesApi.ts", { "./authenticatedApi": authenticated, "./catalogApi": catalog, "./packagingPresets": packagingHelpers });
const { pendingVariantCombinations, generateListingVariants, applyListingAmount, applyListingQuantity, listingAmount, listingQuantity } = loadTs("lib/listingVariants.ts");
const { packagingPresets } = loadTs("constants/packaging.ts");
const { resolvePackagingPreset, savedPackageLabel } = packagingHelpers;
const { normalizePickupPhone, phoneInputToInternational, pickupContactError } = loadTs("lib/listingPickupContact.ts");
const pickupContactHelpers = { normalizePickupPhone, phoneInputToInternational, pickupContactError };
const { savedPickupOptions, validSavedPickupAddress, loadSavedPickupAddresses } = loadTs("lib/savedPickupAddresses.ts", { "./catalogApi": catalog, "./listingPickupContact": pickupContactHelpers });
let fixture;
const draft = () => ({ name: "", description: "", basePrice: null, categoryIds: [], media: [], variants: [], deletedVariantIds: [], status: "DRAFT" });
test("listing pickup contact requires phone and email and rejects invalid contact formats", () => {
  const valid = { phone_number: "+234 809 277 5863", email: "pickup@example.com" };
  assert.equal(pickupContactError(valid), "");
  assert.match(pickupContactError({ ...valid, phone_number: null }), /phone number/);
  assert.match(pickupContactError({ ...valid, phone_number: "   " }), /phone number/);
  for (const phone_number of ["123", "1234567890123456", "call me", "+234+8092775863", "08092775863", "2348092775863", "+0001234567", "+1234567890123456"]) assert.match(pickupContactError({ ...valid, phone_number }), /international format/);
  assert.match(pickupContactError({ ...valid, email: null }), /email address/);
  assert.match(pickupContactError({ ...valid, email: "   " }), /email address/);
  for (const email of ["pickup", "pickup@", "pickup@invalid", "pickup @example.com"]) assert.match(pickupContactError({ ...valid, email }), /valid pickup email/);
  assert.equal(pickupContactError({ phone_number: " +234 (809) 277-5863 ", email: " pickup@example.com " }), "");
  assert.equal(pickupContactError({ phone_number: "+14155552671", email: "pickup@example.com" }), "");
  assert.equal(normalizePickupPhone(" +234 (809) 277-5863 "), "+2348092775863");
  assert.equal(normalizePickupPhone(null), "");
});
test("the existing phone selector saves one international dial code and handles Nigerian local numbers", () => {
  const nigeria = { countryCode: "ng", dialCode: "234" };
  assert.equal(phoneInputToInternational("2348012345678", nigeria), "+2348012345678");
  assert.equal(phoneInputToInternational("23408012345678", nigeria), "+2348012345678");
  assert.equal(phoneInputToInternational("+234 (801) 234-5678", nigeria), "+2348012345678");
  assert.equal(phoneInputToInternational("14155552671", { countryCode: "us", dialCode: "1" }), "+14155552671");
  assert.equal(phoneInputToInternational("442079460958", { countryCode: "gb", dialCode: "44" }), "+442079460958");
  assert.equal(phoneInputToInternational("39066982", { countryCode: "it", dialCode: "39" }), "+39066982");
  assert.equal(phoneInputToInternational("", nigeria), "");
  assert.match(pickupContactError({ phone_number: phoneInputToInternational("234", nigeria), email: "pickup@example.com" }), /international format/);
});
before(async () => {
  fixture = createCatalogServer();
  await new Promise(resolve => fixture.server.listen(0, "127.0.0.1", resolve));
  process.env.NEXT_PUBLIC_BASE_URL = `http://127.0.0.1:${fixture.server.address().port}/dreamplanet/api/v1/`;
});
after(async () => { await new Promise(resolve => fixture.server.close(resolve)); });
beforeEach(() => { tokens.set("auth_token", "catalog-test-token"); });

test("admin collections send authenticated POST JSON filters and map paginated rows", async () => {
  const page = await catalogApi.listings({ page: 1, perPage: 16, status: "ACTIVE", categoryId: "1", searchString: "Catalog" });
  assert.equal(page.totalDocs, 25); assert.equal(page.docs.length, 16); assert.equal(page.hasNextPage, true);
  assert.equal(page.docs[0].status, "ACTIVE"); assert.equal(page.docs[0].id, "25");
  assert.equal(page.category_options[0].imageUrl, "https://example.com/category.jpg");
  const request = fixture.requests.at(-1);
  assert.equal(request.method, "POST"); assert.equal(request.headers.authorization, "Bearer catalog-test-token");
  assert.match(request.headers["content-type"], /application\/json/);
  assert.deepEqual(request.body, { page: 1, perPage: 16, status: "published", category_id: 1, searchString: "Catalog" });
  const later = await catalogApi.listings({ page: 2, perPage: 16 });
  assert.equal(later.docs.length, 9); assert.equal(Object.hasOwn(later, "category_options"), false);
});
test("blank drafts persist nullable fields and the server-generated numeric ID", async () => {
  const listing = await catalogApi.saveListing(draft());
  assert.match(listing.id, /^\d+$/); assert.equal(listing.status, "DRAFT"); assert.equal(listing.name, ""); assert.equal(listing.basePrice, null);
  const request = fixture.requests.at(-1);
  assert.equal(Object.hasOwn(request.body, "id"), false); assert.equal(request.body.name, null); assert.equal(request.body.description, null);
  assert.equal(Object.hasOwn(request.body, "deleted_variant_ids"), false);
});
test("listing edits keep UUIDs, zero overrides, explicit removals and primary image metadata", async () => {
  const original = await catalogApi.listing("1");
  const inventory = await catalogApi.inventory("1");
  const saved = await catalogApi.saveListing({ ...draft(), id: "1", name: original.name, description: original.description, basePrice: 20, categoryIds: ["1", "2"], media: [...original.media, { url: "https://example.com/second.jpg", name: "second.jpg", type: "image/jpeg", sizeBytes: 123 }], variants: [{ ...inventory[0], priceOverride: 0, stock: 8 }], status: "ACTIVE" });
  const body = fixture.requests.at(-1).body;
  assert.equal(body.id, 1); assert.deepEqual(body.category_ids, [1, 2]); assert.equal(body.variants[0].id, inventory[0].id);
  assert.equal(body.variants[0].price_override, 0); assert.equal(Object.hasOwn(body.variants[0], "reserved_units"), false);
  assert.equal(body.images[0].is_primary, true); assert.equal(body.images[1].is_primary, false); assert.equal(body.images[1].size_bytes, 123);
  assert.equal(saved.priceMin, 0);
  await catalogApi.saveListing({ ...draft(), id: "1", name: original.name, description: original.description, basePrice: 20, categoryIds: ["1", "2"], media: original.media, deletedVariantIds: [inventory[0].id], status: "ACTIVE" });
  assert.deepEqual(fixture.requests.at(-1).body.deleted_variant_ids, [inventory[0].id]);
  assert.equal((await catalogApi.listing("1")).status, "ARCHIVED"); assert.deepEqual(await catalogApi.inventory("1"), []);
});
test("a default variant sends null color, size and override rather than reserved stock", () => {
  const body = listingBody({ ...draft(), basePrice: 0, variants: [{ id: "69f556b3-e0f4-4480-ac49-cacc4b1ff997", color: "", size: "", stock: 0, price: 0, reserved: 3, priceOverride: null }] });
  assert.deepEqual(body.variants[0], { id: "69f556b3-e0f4-4480-ac49-cacc4b1ff997", color_name: null, color_hex: null, size: null, price_override: null, on_hand_units: 0 });
  assert.equal(body.base_price, 0);
});
test("variant selection produces every missing combination without changing existing stock, IDs or overrides", () => {
  const existing = [{ id: "original-uuid", color: "#0B0C0E", size: "S", stock: 10, reserved: 2, priceOverride: 0, packageId: 1 }];
  const before = JSON.stringify(existing);
  assert.deepEqual(pendingVariantCombinations(["#0B0C0E"], ["S", "M", "L"], []), [{ color: "#0B0C0E", size: "S" }, { color: "#0B0C0E", size: "M" }, { color: "#0B0C0E", size: "L" }]);
  assert.equal(pendingVariantCombinations(["#0b0c0e", "#A70000"], ["S", "M", "L"], existing).length, 5);
  assert.equal(JSON.stringify(existing), before);
  assert.equal(pendingVariantCombinations([], [], existing).length, 0);
  assert.equal(pendingVariantCombinations(["#0b0c0e", "#0B0C0E"], ["s", "S"], existing).length, 0);
  assert.deepEqual(pendingVariantCombinations([], ["XL"], []), [{ color: "", size: "XL" }]);
});

test("automatic variants inherit shared quantity, amount and packaging for every selected combination", () => {
  let sequence = 0;
  const defaults = { amount: 20, quantity: 10, packageId: 7, colorName: color => color, createId: () => `generated-${++sequence}` };
  const first = generateListingVariants({ ...defaults, colors: ["#000000", "#abcdef"], sizes: ["S", "M", "L"], variants: [], generatedIds: new Set() });
  assert.equal(first.variants.length, 6); assert.equal(first.variants.reduce((total, item) => total + item.stock, 0), 60);
  assert.ok(first.variants.every(item => item.price === 20 && item.priceOverride === null && item.packageId === 7));
  const next = generateListingVariants({ ...defaults, colors: ["#000000", "#abcdef", "#123456"], sizes: ["S", "M", "L"], ...first });
  assert.equal(next.variants.length, 9); assert.equal(next.variants.reduce((total, item) => total + item.stock, 0), 90);
  assert.deepEqual(next.variants.slice(0, 6), first.variants);
  const repeat = generateListingVariants({ ...defaults, colors: ["#ABCDEF", "#abcdef"], sizes: ["s", "S", "M", "L"], ...next });
  assert.deepEqual(repeat.variants, next.variants);
});

test("color selection uses only chosen sizes and explicit all-size selection inherits shared defaults", () => {
  const availableSizes = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
  const defaults = { amount: 20, quantity: 10, packageId: 1, colorName: color => color };
  const first = generateListingVariants({ ...defaults, colors: ["#abcdef"], sizes: [], variants: [], generatedIds: new Set() });
  assert.equal(first.variants.length, 1); assert.equal(first.variants[0].size, "");
  const partial = generateListingVariants({ ...defaults, colors: ["#abcdef", "#123456"], sizes: ["S", "M"], ...first });
  assert.equal(partial.variants.length, 4); assert.ok(partial.variants.every(item => ["S", "M"].includes(item.size)));
  const all = generateListingVariants({ ...defaults, colors: ["#abcdef", "#123456"], sizes: availableSizes, ...partial });
  assert.equal(all.variants.length, 14); assert.equal(all.variants.reduce((total, item) => total + item.stock, 0), 140);
  assert.deepEqual(all.variants.slice(0, 4), partial.variants);
  assert.ok(all.variants.every(item => item.price === 20 && item.priceOverride === null && item.packageId === 1));
});

test("automatic color-only placeholders become sized rows without losing IDs or manual and saved variants", () => {
  let sequence = 0;
  const defaults = { amount: 20, quantity: 10, packageId: 7, colorName: color => color, createId: () => `generated-${++sequence}` };
  const first = generateListingVariants({ ...defaults, colors: ["#abcdef"], sizes: [], variants: [], generatedIds: new Set() });
  const placeholder = { ...first.variants[0], stock: 17, priceOverride: 4 };
  const saved = { ...placeholder, id: "saved-uuid", reserved: 2 };
  const next = generateListingVariants({ ...defaults, colors: ["#abcdef"], sizes: ["S", "M"], variants: [placeholder, saved], generatedIds: first.generatedIds });
  assert.equal(next.variants.length, 3); assert.deepEqual(next.variants.find(item => item.id === saved.id), saved);
  const upgraded = next.variants.find(item => item.id === placeholder.id);
  assert.equal(upgraded.size, "S"); assert.equal(upgraded.stock, 17); assert.equal(upgraded.priceOverride, 4); assert.equal(upgraded.packageId, 7);
  const sizeOnly = generateListingVariants({ ...defaults, colors: [], sizes: ["L"], variants: [], generatedIds: new Set() });
  const colored = generateListingVariants({ ...defaults, colors: ["#abcdef"], sizes: ["L"], ...sizeOnly });
  assert.equal(colored.variants.length, 1); assert.equal(colored.variants[0].id, sizeOnly.variants[0].id); assert.equal(colored.variants[0].color, "#abcdef");
});

test("deselecting a color removes its generated and saved rows while retaining other colors and defaults", () => {
  let sequence = 0;
  const defaults = { amount: 20, quantity: 10, packageId: 7, colorName: color => color, createId: () => `generated-${++sequence}` };
  const colors = ["#abcdef", "#123456"];
  const first = generateListingVariants({ ...defaults, colors, previousColors: [], sizes: ["S", "M"], variants: [], generatedIds: new Set() });
  const saved = { ...first.variants[0], id: "saved-uuid", color: "#ABCDEF", stock: 17, priceOverride: 4 };
  const manual = { ...saved, id: "manual-default", color: "", size: "" };
  const next = generateListingVariants({ ...defaults, colors: ["#123456"], previousColors: colors, sizes: ["S", "M"], variants: [...first.variants, saved, manual], generatedIds: first.generatedIds });
  assert.deepEqual(next.variants, [...first.variants.filter(item => item.color === "#123456"), manual]);
  assert.deepEqual([...next.generatedIds], next.variants.filter(item => item.color).map(item => item.id));
  assert.equal(first.variants.length, 4); assert.equal(saved.stock, 17);
});

test("removing the last color clears its rows without adding size-only replacements and reselecting restores chosen sizes", () => {
  const defaults = { amount: 20, quantity: 10, packageId: 7, colorName: color => color };
  const sizes = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
  const first = generateListingVariants({ ...defaults, colors: ["#abcdef"], previousColors: [], sizes, variants: [], generatedIds: new Set() });
  const empty = generateListingVariants({ ...defaults, colors: [], previousColors: ["#abcdef"], sizes, ...first });
  assert.deepEqual(empty.variants, []); assert.equal(empty.generatedIds.size, 0);
  const noColor = generateListingVariants({ ...defaults, colors: [], previousColors: [], sizes: ["S"], ...empty });
  assert.deepEqual(noColor.variants, []);
  const restored = generateListingVariants({ ...defaults, colors: ["#abcdef"], previousColors: [], sizes, ...empty });
  assert.equal(restored.variants.length, 7); assert.deepEqual(restored.variants.map(item => item.size), sizes);
});

test("color deselection cannot remove reserved variants or partially change the selection", () => {
  const variants = [{ id: "reserved", color: "#abcdef", size: "S", price: 20, stock: 10, reserved: 2 }];
  const before = JSON.stringify(variants);
  const generatedIds = new Set(["reserved"]);
  assert.throws(() => generateListingVariants({ colors: [], previousColors: ["#ABCDEF"], sizes: ["S"], variants, generatedIds, amount: 20, quantity: 10, packageId: 7, colorName: color => color }), /reserved stock/);
  assert.equal(JSON.stringify(variants), before); assert.deepEqual([...generatedIds], ["reserved"]);
});

test("shared amount resets overrides and shared quantity preserves reserved stock and rejects partial input", () => {
  const variants = [{ id: "saved", color: "#000000", size: "S", price: 8, priceOverride: 8, stock: 12, reserved: 3, packageId: 7 }];
  const priced = applyListingAmount(variants, 20); assert.equal(priced[0].price, 20); assert.equal(priced[0].priceOverride, null);
  assert.equal(priced[0].id, "saved"); assert.equal(priced[0].packageId, 7); assert.equal(variants[0].priceOverride, 8);
  const individual = [{ ...priced[0], priceOverride: 30 }]; assert.equal(applyListingAmount(individual, 25)[0].priceOverride, null);
  assert.equal(applyListingQuantity(priced, 10)[0].stock, 10); assert.equal(applyListingQuantity(priced, 10)[0].reserved, 3);
  assert.throws(() => applyListingQuantity(priced, 2), /reserved stock/); assert.equal(priced[0].stock, 12);
  for (const value of ["", ".", "20.", "-1", "abc", "1.234", "10000000000"]) assert.equal(listingAmount(value), null);
  for (const value of ["", "-1", "1.5", "1e2", "abc", "2147483648"]) assert.equal(listingQuantity(value), null);
  assert.equal(listingAmount("0"), 0); assert.equal(listingAmount("20.50"), 20.5); assert.equal(listingQuantity("0"), 0);
});

const sharedPickup = { contact_name: "Pickup Admin", address1: "10 Test Street", city: "Lagos", country_code: "NG", latitude: 6.5, longitude: 3.4, phone_number: "+2348012345678", email: "pickup@example.com" };
test("saved pickup addresses are normalized, deduplicated and ordered newest first with complete contacts", () => {
  const rows = [
    { id: "1", createdAt: "2026-12-01", pickupAddress: sharedPickup },
    { id: "2", createdAt: "2026-12-03", pickupAddress: { ...sharedPickup, phone_number: "+234 (801) 234-5678", email: " PICKUP@example.com " } },
    { id: "3", createdAt: "2026-12-03", pickupAddress: { ...sharedPickup, address1: "20 Test Street" } },
    { id: "4", createdAt: "2026-12-04", pickupAddress: { ...sharedPickup, email: null } },
  ];
  const options = savedPickupOptions(rows); assert.deepEqual(options.map(item => item.id), ["3", "2"]);
  assert.equal(options[1].address.phone_number, sharedPickup.phone_number); assert.equal(options[1].address.email, sharedPickup.email);
  assert.equal(validSavedPickupAddress({ ...sharedPickup, latitude: null }), null);
  assert.equal(validSavedPickupAddress({ ...sharedPickup, latitude: 91 }), null);
  assert.equal(validSavedPickupAddress({ ...sharedPickup, phone_number: "08012345678" }), null);
  assert.equal(validSavedPickupAddress({ ...sharedPickup, contact_name: "" }), null);
  assert.equal(validSavedPickupAddress({ ...sharedPickup, latitude: "0", longitude: "0" }).latitude, 0);
});

test("shared pickup discovery follows every page and limits missing-address detail reads", async () => {
  const rows = Array.from({ length: 9 }, (_, index) => ({ id: String(index + 1), createdAt: `2026-12-${String(index + 1).padStart(2, "0")}` }));
  rows[0].pickupAddress = null;
  let reading = 0, maximum = 0; const pages = [], details = [];
  const api = { listings: async body => { pages.push(body); return { docs: body.page === 1 ? rows.slice(0, 5) : rows.slice(5), hasNextPage: body.page === 1 }; }, listing: async id => {
    details.push(id); reading++; maximum = Math.max(maximum, reading); await new Promise(resolve => setTimeout(resolve, 2)); reading--;
    if (id === "9") throw new CatalogError("Deleted listing", 404);
    return { ...rows.find(row => row.id === id), pickupAddress: { ...sharedPickup, address1: `${id} Test Street` } };
  } };
  const helper = loadTs("lib/savedPickupAddresses.ts", { "./catalogApi": { catalogApi: api, CatalogError }, "./listingPickupContact": pickupContactHelpers });
  const options = await helper.loadSavedPickupAddresses(); assert.equal(options[0].id, "8"); assert.equal(options.length, 7);
  assert.deepEqual(pages, [{ page: 1, perPage: 100 }, { page: 2, perPage: 100 }]); assert.equal(details.includes("1"), false); assert.ok(maximum <= 4);
});

test("a saved listing makes its complete pickup address reusable from a fresh backend read", async () => {
  const first = await catalogApi.saveListing({ ...draft(), name: "Shared pickup fixture", pickupAddress: sharedPickup });
  const options = await loadSavedPickupAddresses(); assert.ok(options.some(option => option.id === first.id));
  const selected = options.find(option => option.id === first.id).address;
  const second = await catalogApi.saveListing({ ...draft(), name: "Reused pickup fixture", pickupAddress: selected });
  assert.deepEqual(second.pickupAddress, { ...first.pickupAddress, city_name: "Lagos" });
  const fresh = await loadSavedPickupAddresses(); assert.equal(fresh.filter(option => option.address.address1 === sharedPickup.address1).length, 1);
});
test("pickup, preparation days and local package IDs persist with explicit nulls and zero values", async () => {
  const pickupAddress = { contact_name: "Catalog Test", address1: "10 Test Street", city: "Lagos", country_code: "NG", latitude: 6.5, longitude: 3.4 };
  const saved = await catalogApi.saveListing({ ...draft(), pickupAddress, productionMinDays: 0, productionMaxDays: 3, variants: [{ id: "69f556b3-e0f4-4480-ac49-cacc4b1ff997", color: "#0B0C0E", colorName: "Black", size: "XL", stock: 10, reserved: 0, price: 20, priceOverride: null, packageId: 1 }] });
  assert.deepEqual(saved.pickupAddress, pickupAddress); assert.equal(saved.productionMinDays, 0); assert.equal(saved.productionMaxDays, 3);
  const body = fixture.requests.at(-1).body;
  assert.deepEqual(body.pickup_address, pickupAddress); assert.equal(body.production_min_days, 0); assert.equal(body.variants[0].package_id, 1); assert.equal(typeof body.variants[0].package_id, "number");
  assert.equal((await catalogApi.inventory(saved.id))[0].packageId, 1);
  const cleared = listingBody({ ...draft(), id: saved.id, pickupAddress: null, productionMinDays: null, productionMaxDays: null, variants: [{ id: "69f556b3-e0f4-4480-ac49-cacc4b1ff997", color: "", size: "", stock: 10, reserved: 0, price: 0, packageId: null }] });
  assert.equal(cleared.pickup_address, null); assert.equal(cleared.production_max_days, null); assert.equal(cleared.variants[0].package_id, null);
  assert.equal(Object.hasOwn(listingBody(draft()), "pickup_address"), false);
});
test("packaging follows the data envelope and every page; custom creation returns the local numeric ID", async () => {
  for (let index = 0; index < 21; index++) fixture.packages.push({ ...fixture.packages[0], id: 1000 + index, name: "Fixture package " + index });
  const packages = await shippingPackagesApi.all(); assert.equal(packages.length, fixture.packages.length);
  assert.ok(fixture.requests.some(request => request.route === "order/packages/get-all" && request.body.page === 2 && request.body.perPage === 20));
  const saved = await shippingPackagesApi.create({ length: 42, width: 28, height: 30, weight: 2 });
  assert.equal(typeof saved.id, "number"); assert.equal(saved.weight, 2); assert.notEqual(saved.id, saved.provider_package_id);
  const body = fixture.requests.at(-1).body; assert.equal(body.size_unit, "cm"); assert.equal(body.weight_unit, "kg"); assert.equal(body.type, "box"); assert.equal(Object.hasOwn(body, "id"), false);
  const count = fixture.requests.length;
  await assert.rejects(shippingPackagesApi.create({ length: 0, width: 28, height: 30, weight: 2 }), CatalogError); assert.equal(fixture.requests.length, count);
  fixture.failNext(500, "Provider unavailable"); await assert.rejects(shippingPackagesApi.create({ length: 42, width: 28, height: 30, weight: 2 }), error => error.status === 500 && error.message === "Provider unavailable");
});
test("packaging presets resolve real IDs by geometry without relabelling custom packages", () => {
  const medium = packagingPresets.find(item => item.key === "medium");
  const wrong = { ...fixture.packages[1], id: 900, length: 4, width: 4, height: 2 };
  assert.equal(resolvePackagingPreset([wrong], medium), undefined);
  assert.equal(resolvePackagingPreset([wrong, fixture.packages[1]], medium).id, 2);
  const second = { ...fixture.packages[1], id: 901 };
  assert.equal(resolvePackagingPreset([{ ...second, provider_package_code: null }], medium), undefined);
  assert.equal(resolvePackagingPreset([{ ...second, provider: "easyship" }], medium), undefined);
  assert.equal(resolvePackagingPreset([fixture.packages[1], second], medium, 901).id, 901);
  assert.equal(resolvePackagingPreset([{ ...second, size_unit: "in" }], medium), undefined);
  assert.equal(resolvePackagingPreset([{ ...second, weight: 0 }], medium), undefined);
  const custom = { ...fixture.packages[1], id: 902, name: "Custom package", length: 54.76, width: 42.06, height: 33.49, weight: 30 };
  assert.equal(resolvePackagingPreset([custom], packagingPresets.find(item => item.key === "25kg")), undefined);
  assert.equal(savedPackageLabel(custom), "30kg box");
});
test("creating an unavailable standard preset retains its name, type and entered weight", async () => {
  const tube = packagingPresets.find(item => item.key === "tube");
  const saved = await shippingPackagesApi.create({ length: tube.length, width: tube.width, height: tube.height, weight: 3 }, tube);
  assert.equal(saved.name, "Tube"); assert.equal(saved.type, "tube"); assert.equal(saved.weight, 3);
  assert.equal(fixture.requests.at(-1).body.description, tube.description);
  assert.equal(resolvePackagingPreset([saved], tube).id, saved.id);
});
test("category writes, status changes, assignment replacement and deletion use the documented routes", async () => {
  const saved = await catalogApi.saveCategory({ name: " New collection ", picture: { url: "https://example.com/new.jpg", name: "new.jpg", type: "image/jpeg" }, productIds: ["2"] });
  assert.equal(saved.status, "ARCHIVED"); assert.equal(saved.name, "New collection"); assert.equal(Object.hasOwn(fixture.requests.at(-1).body, "productIds"), false);
  await catalogApi.categoryStatus(saved.id, "PUBLISHED");
  assert.equal((await catalogApi.category(saved.id)).status, "PUBLISHED");
  await catalogApi.saveCategory({ name: "Edited collection", picture: saved.picture, productIds: [] }, saved.id);
  await catalogApi.assignCategories("3", ["1", saved.id]);
  assert.deepEqual((await catalogApi.listing("3")).categories.map(item => item.id), ["1", saved.id]);
  await assert.rejects(catalogApi.deleteCategory(saved.id), error => error.status === 409);
  await catalogApi.assignCategories("3", ["1"]); await catalogApi.deleteCategory(saved.id);
  await assert.rejects(catalogApi.category(saved.id), error => error.status === 404);
});
test("inventory, single variant, category listings and activity retain their distinct response shapes", async () => {
  const inventory = await catalogApi.inventory("2");
  assert.equal(inventory[0].reserved, 2); assert.equal(inventory[0].priceOverride, null);
  assert.equal((await catalogApi.variant(inventory[0].id)).id, inventory[0].id);
  const rows = await catalogApi.categoryListings("1", { page: 1, perPage: 3, status: "ACTIVE" }); assert.equal(rows.docs.length, 3);
  const activity = await catalogApi.activity("2", 1); assert.equal(activity.docs[0].event_type, "listing_created");
  await assert.rejects(catalogApi.deleteListing("2"), error => error.status === 409);
  await catalogApi.listingStatus("4", "ARCHIVED"); assert.equal((await catalogApi.listing("4")).status, "ARCHIVED");
  await catalogApi.deleteListing("4"); await assert.rejects(catalogApi.listing("4"), error => error.status === 404);
});
test("all category options and category assignments follow pagination to completion", async () => {
  for (let index = 0; index < 100; index++) {
    fixture.categories.push({ ...fixture.categories[0], id: 1000 + index, name: "Extra category " + index });
    fixture.listings.push({ ...fixture.listings[0], id: 1000 + index, category_ids: [1], name: "Extra listing " + index });
  }
  assert.equal((await allCategoryOptions()).length, fixture.categories.length);
  const rows = await allCategoryListings("1");
  assert.equal(rows.length, fixture.listings.filter(item => item.category_ids.includes(1)).length);
  assert.ok(fixture.requests.some(request => request.route === "categories/admin/get-all" && request.body.page === 2 && request.body.perPage === 100));
  assert.ok(fixture.requests.some(request => request.route === "categories/admin/get-listings" && request.body.page === 2 && request.body.perPage === 100));
});
test("validation and publishing errors retain field paths and missing fields", async () => {
  fixture.failNext(400, "Invalid price", { errors: [{ path: "base_price", msg: "Price must be positive" }] });
  await assert.rejects(catalogApi.saveListing(draft()), error => error instanceof CatalogError && error.fields.base_price === "Price must be positive");
  fixture.failNext(400, "Cannot publish", { missing_fields: ["description", "variants"] });
  await assert.rejects(catalogApi.listingStatus("2", "ACTIVE"), error => error.missingFields.includes("variants") && error.message.includes("description"));
});
test("failed saves expose the exact JSON payload and server response without credentials or changing the request", async () => {
  const input = { ...draft(), name: "Diagnostic fixture", media: [{ url: "https://example.com/image.jpg", name: "image.jpg", type: "image/jpeg", metadata: { authorization: "Bearer fixture-secret", nested: { apiKey: "fixture-key", size: "M" } } }] };
  fixture.failNext(500, "Sorry an error occurred", { code: "SERVER_FAILURE" });
  await assert.rejects(catalogApi.saveListing(input), error => {
    assert.equal(error.status, 500); assert.equal(error.diagnostic.status, 500); assert.equal(error.diagnostic.method, "POST");
    assert.ok(error.diagnostic.url.endsWith("/listings/admin/create")); assert.equal(error.diagnostic.payload.name, "Diagnostic fixture");
    assert.equal(error.diagnostic.payload.images[0].metadata.authorization, "[redacted]"); assert.equal(error.diagnostic.payload.images[0].metadata.nested.apiKey, "[redacted]"); assert.equal(error.diagnostic.payload.images[0].metadata.nested.size, "M");
    assert.equal(error.diagnostic.response.message, "Sorry an error occurred"); assert.equal(error.diagnostic.response.code, "SERVER_FAILURE"); assert.ok(!Number.isNaN(Date.parse(error.diagnostic.occurred_at)));
    assert.equal(JSON.stringify(error.diagnostic).includes("catalog-test-token"), false); assert.equal(JSON.stringify(error.diagnostic).includes("fixture-secret"), false);
    return true;
  });
  assert.equal(fixture.requests.at(-1).body.images[0].metadata.authorization, "Bearer fixture-secret");
});

test("invalid numeric IDs never issue a request", async () => {
  const count = fixture.requests.length;
  for (const id of ["0", "abc", "listing-123", "2147483648", "1.5"]) await assert.rejects(catalogApi.listing(id), CatalogError);
  assert.equal(fixture.requests.length, count);
});
test("image uploads return HTTPS URLs and metadata before catalog persistence", async () => {
  const fetchBefore = global.fetch;
  const cloudBefore = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const presetBefore = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;
  process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = "catalog-fixture";
  process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET = "fixture-preset";
  try {
    global.fetch = async (url, options) => {
      assert.equal(url, "https://api.cloudinary.com/v1_1/catalog-fixture/image/upload");
      assert.equal(options.method, "POST"); assert.equal(options.body.get("upload_preset"), "fixture-preset");
      assert.equal(options.body.get("file").name, "photo.png");
      return { ok: true, json: async () => ({ secure_url: "https://example.com/uploaded.png", bytes: 100, width: 640, height: 480 }) };
    };
    const uploaded = await uploadCatalogImage(new File(["fixture"], "photo.png", { type: "image/png" }));
    assert.deepEqual(uploaded, { url: "https://example.com/uploaded.png", name: "photo.png", type: "image/png", sizeBytes: 100, width: 640, height: 480 });
    global.fetch = async () => ({ ok: true, json: async () => ({ secure_url: "data:image/png;base64,invalid" }) });
    await assert.rejects(uploadCatalogImage(new File(["fixture"], "photo.png", { type: "image/png" })), CatalogError);
  } finally {
    global.fetch = fetchBefore;
    if (cloudBefore === undefined) delete process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME; else process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = cloudBefore;
    if (presetBefore === undefined) delete process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET; else process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET = presetBefore;
  }
});
test("401 uses the shared authentication handler to clear the token and redirect", async () => {
  tokens.set("auth_token", "expired");
  await assert.rejects(catalogApi.categories(), error => error.status === 401);
  assert.equal(tokens.has("auth_token"), false); assert.deepEqual(redirects, ["/login"]); assert.equal(dispatched.length, 1);
});
