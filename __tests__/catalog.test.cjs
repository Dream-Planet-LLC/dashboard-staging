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
const { catalogApi, listingBody, CatalogError, allCategoryListings, allCategoryOptions, uploadCatalogImage } = loadTs("lib/catalogApi.ts", { "./authenticatedApi": authenticated });
let fixture;
const draft = () => ({ name: "", description: "", basePrice: null, categoryIds: [], media: [], variants: [], deletedVariantIds: [], status: "DRAFT" });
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
