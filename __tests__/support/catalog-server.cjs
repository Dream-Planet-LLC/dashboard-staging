const http = require("node:http");
const { randomUUID } = require("node:crypto");

function createCatalogServer() {
  const requests = [];
  const date = "2026-12-01T13:44:30.591Z";
  const categories = Array.from({ length: 18 }, (_, index) => ({ id: index + 1, name: index === 0 ? "Clothing" : "Collection " + (index + 1), image_url: "https://example.com/category.jpg", status: index < 12 ? "published" : "archived", created_by: 1, createdAt: date, updatedAt: date }));
  const listings = Array.from({ length: 25 }, (_, index) => ({ id: index + 1, name: "Catalog shirt " + (index + 1), description: "Fixture shirt description", base_price: 20, images: [{ url: "https://example.com/shirt.jpg", is_primary: true }], category_ids: index === 0 ? [1, 2] : [1], status: "published", created_by: 1, creator: { id: 1, first_name: "Catalog", last_name: "Tester" }, createdAt: date, updatedAt: date }));
  const variants = new Map(listings.map(listing => [listing.id, [{ id: randomUUID(), listing_id: listing.id, color_name: "Black", color_hex: "#000000", size: "M", price_override: null, on_hand_units: 10, reserved_units: listing.id === 2 ? 2 : 0, createdAt: date, updatedAt: date }]]));
  const events = new Map(listings.map(listing => [listing.id, [{ id: listing.id, listing_id: listing.id, event_type: "listing_created", actor_id: 1, actor: listing.creator, createdAt: date, changes: { name: listing.name, base_price: 20, status: "published" } }]]));
  const packages = [
    { id: 1, name: "Small box", type: "box", description: "Small documents", length: 27.6, width: 31.1, height: 3.8, weight: 1, size_unit: "cm", weight_unit: "kg", images: [], provider: "terminal_africa", provider_package_id: "fixture-package-id", provider_package_code: "fixture-box-code" },
    { id: 2, name: "Medium box", type: "box", description: null, length: 29.2, width: 33, height: 6, weight: 2, size_unit: "cm", weight_unit: "kg", images: [], provider: "terminal_africa", provider_package_id: "fixture-medium-id", provider_package_code: "fixture-medium-code" },
  ];
  let failure;
  const categoryDto = category => ({ ...category, listings_count: listings.filter(listing => listing.category_ids.includes(category.id)).length });
  const variantDto = variant => { const listing = listings.find(item => item.id === variant.listing_id); return { ...variant, effective_price: variant.price_override ?? listing.base_price, available_units: variant.on_hand_units - variant.reserved_units }; };
  const listingDto = (listing, overview = true) => {
    const stock = (variants.get(listing.id) || []).map(variantDto);
    const prices = stock.map(item => item.effective_price).filter(item => item !== null);
    const result = { ...listing, categories: listing.category_ids.map(id => categories.find(item => item.id === id)).filter(Boolean).map(categoryDto), primary_image: listing.images.find(item => item.is_primary)?.url || null, currency: "USD", total_units_sold: 0, total_revenue: 0, total_colors: new Set(stock.map(item => item.color_hex?.toLowerCase()).filter(Boolean)).size, total_variants: stock.length, total_on_hand_units: stock.reduce((total, item) => total + item.on_hand_units, 0), total_reserved_units: stock.reduce((total, item) => total + item.reserved_units, 0), total_available_units: stock.reduce((total, item) => total + item.available_units, 0), price_min: prices.length ? Math.min(...prices) : null, price_max: prices.length ? Math.max(...prices) : null };
    delete result.category_ids;
    if (!overview) { delete result.description; delete result.images; }
    return result;
  };
  function paginate(rows, body, options) {
    const page = body.page ?? 1, limit = body.perPage ?? 20;
    const totalPages = Math.ceil(rows.length / limit);
    return { docs: rows.slice((page - 1) * limit, page * limit), totalDocs: rows.length, page, limit, totalPages, hasPrevPage: page > 1, hasNextPage: page < totalPages, ...(options && page === 1 ? { category_options: categories.map(categoryDto) } : {}) };
  }
  const server = http.createServer(async (request, response) => {
    response.setHeader("Access-Control-Allow-Origin", "*");
    response.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
    response.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    response.setHeader("Content-Type", "application/json");
    if (request.method === "OPTIONS") { response.writeHead(204); response.end(); return; }
    let raw = ""; for await (const chunk of request) raw += chunk;
    const body = raw ? JSON.parse(raw) : {};
    const route = request.url.replace("/dreamplanet/api/v1/", "");
    requests.push({ route, body, headers: request.headers, method: request.method });
    const send = (status, value) => { response.writeHead(status); response.end(JSON.stringify(value)); };
    const ok = (value, status = 200) => send(status, { error: false, message: "successful", response: value });
    const error = (status, message, extra = {}) => send(status, { error: true, message, ...extra });
    if (failure) { const next = failure; failure = undefined; error(next.status, next.message, next.extra); return; }
    if (route === "admin-settings/login-admin") { ok({ token: "catalog-test-token", admin: { id: 1, first_name: "Catalog", last_name: "Tester", email: "catalog@example.test" }, role: { id: 1, features: ["full_access"] } }); return; }
    if (request.headers.authorization !== "Bearer catalog-test-token") { error(401, "Unauthorized"); return; }
    if (request.method !== "POST" || request.url.includes("?")) { error(400, "Expected POST JSON without query parameters"); return; }
    if (route === "order/packages/get-all") { send(200, { error: false, message: "Packages retrieved successfully", data: { packages: paginate(packages, body) } }); return; }
    if (route === "order/packages/create") {
      if (["length", "width", "height", "weight"].some(key => !(body[key] > 0))) { error(400, "Package dimensions must be positive."); return; }
      const saved = { id: Math.max(...packages.map(item => item.id)) + 1, provider: "terminal_africa", provider_package_id: "provider-fixture-id", provider_package_code: "provider-fixture-code", description: null, images: [], ...body };
      packages.push(saved); send(200, { error: false, message: "Package created successfully", data: { package: saved } }); return;
    }
    const category = categories.find(item => item.id === (body.id ?? body.category_id));
    const listing = listings.find(item => item.id === body.id);
    const filter = rows => rows.filter(item => (!body.searchString || (item.name || "").toLowerCase().includes(body.searchString.trim().toLowerCase())) && (!body.status || body.status === "all" || item.status === body.status));
    if (route === "categories/admin/get-all") { ok(paginate(filter(categories).map(categoryDto), body)); return; }
    if (route === "categories/admin/get-by-id") { category ? ok(categoryDto(category)) : error(404, "Category not found."); return; }
    if (route === "categories/admin/create") {
      if (!body.image_url || !/^https?:\/\//.test(body.image_url)) { error(400, "An uploaded image URL is required", { errors: [{ path: "image_url", msg: "Choose a category image." }] }); return; }
      if (categories.some(item => item.name.toLowerCase() === body.name.trim().toLowerCase())) { error(409, "A category with this name already exists."); return; }
      const saved = { id: Math.max(...categories.map(item => item.id)) + 1, name: body.name.trim(), image_url: body.image_url, status: body.status || "archived", created_by: 1, createdAt: date, updatedAt: date }; categories.push(saved); ok(categoryDto(saved), 201); return;
    }
    if (route === "categories/admin/update") { if (!category) { error(404, "Category not found."); return; } Object.assign(category, body); ok(categoryDto(category)); return; }
    if (route === "categories/admin/delete") { if (!category) error(404, "Category not found."); else if (categoryDto(category).listings_count) error(409, "Category has linked listings."); else { categories.splice(categories.indexOf(category), 1); ok({}); } return; }
    if (route === "listings/admin/get-all" || route === "categories/admin/get-listings") {
      if (route === "categories/admin/get-listings" && !categories.some(item => item.id === body.category_id)) { error(404, "Category not found."); return; }
      ok(paginate(filter(listings).filter(item => !body.category_id || item.category_ids.includes(body.category_id)).sort((a, b) => b.id - a.id).map(item => listingDto(item, false)), body, true)); return;
    }
    if (route === "listings/admin/get-variant-by-id") { const variant = Array.from(variants.values()).flat().find(item => item.id === body.id); variant ? ok(variantDto(variant)) : error(404, "Variant not found."); return; }
    if (route === "listings/admin/create" || route === "listings/admin/update") {
      if (route.endsWith("update") && !listing) { error(404, "Listing not found."); return; }
      const saved = listing ? { ...listing, ...body } : { id: Math.max(...listings.map(item => item.id), 0) + 1, name: null, description: null, base_price: null, images: [], category_ids: [], status: "draft", creator: { id: 1, first_name: "Catalog", last_name: "Tester" }, created_by: 1, createdAt: date, updatedAt: date, ...body };
      const rows = (variants.get(saved.id) || []).map(item => ({ ...item }));
      if (rows.some(item => (body.deleted_variant_ids || []).includes(item.id) && item.reserved_units > 0)) { error(409, "Reserved stock prevents variant deletion."); return; }
      const next = rows.filter(item => !(body.deleted_variant_ids || []).includes(item.id));
      for (const patch of body.variants || []) {
        const current = next.find(item => item.id === patch.id);
        if (patch.on_hand_units < (current?.reserved_units || 0)) { error(409, "Stock cannot fall below reserved stock."); return; }
        if ("reserved_units" in patch) { error(400, "Reserved units are read-only."); return; }
        if (current) Object.assign(current, patch); else next.push({ listing_id: saved.id, color_name: null, color_hex: null, size: null, price_override: null, on_hand_units: 0, reserved_units: 0, createdAt: date, updatedAt: date, ...patch });
      }
      if ((body.deleted_variant_ids || []).length && !next.length && rows.length) saved.status = "archived";
      if (saved.status === "published" && (!saved.name?.trim() || !saved.description?.trim() || saved.base_price === null || !saved.category_ids.length || saved.images.filter(item => item.is_primary).length !== 1 || !next.length)) { error(400, "Listing is incomplete", { missing_fields: ["name", "description", "base_price", "category_ids", "images", "variants"] }); return; }
      delete saved.variants; delete saved.deleted_variant_ids;
      if (listing) Object.assign(listing, saved); else listings.push(saved);
      variants.set(saved.id, next);
      const event = { id: Date.now(), listing_id: saved.id, event_type: listing ? "listing_updated" : "listing_created", actor_id: 1, actor: saved.creator, createdAt: new Date().toISOString(), changes: { name: { before: listing?.name || null, after: saved.name } } };
      events.set(saved.id, [event, ...(events.get(saved.id) || [])]);
      ok(listingDto(saved), listing ? 200 : 201); return;
    }
    if (!listing) { error(404, "Listing not found."); return; }
    if (route === "listings/admin/get-by-id") ok(listingDto(listing));
    else if (route === "listings/admin/get-inventory") ok({ listing_id: listing.id, variants: (variants.get(listing.id) || []).map(variantDto) });
    else if (route === "listings/admin/get-activity") ok(paginate(events.get(listing.id) || [], body));
    else if (route === "listings/admin/delete") { if ((variants.get(listing.id) || []).some(item => item.reserved_units)) error(409, "Reserved stock prevents listing deletion."); else { listings.splice(listings.indexOf(listing), 1); variants.delete(listing.id); events.delete(listing.id); ok({}); } }
    else error(404, "Fixture endpoint not found.");
  });
  return { server, requests, categories, listings, variants, packages, failNext: (status, message, extra) => { failure = { status, message, extra }; } };
}
module.exports = { createCatalogServer };
if (require.main === module) {
  const fixture = createCatalogServer();
  fixture.server.listen(5019, "127.0.0.1", () => console.log("Catalog fixture API: http://127.0.0.1:5019/dreamplanet/api/v1"));
}
