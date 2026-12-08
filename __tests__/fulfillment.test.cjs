const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"); const path = require("node:path"); const ts = require("typescript");
const { createFulfillmentServer } = require("./support/fulfillment-server.cjs");
const root = path.join(__dirname, "..");
function load(file, overrides = {}) { const module = { exports: {} }; const source = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText; new Function("require", "module", "exports", source)(name => overrides[name] || require(name), module, module.exports); return module.exports; }
const tokens = new Map(); const redirects = [];
global.localStorage = { getItem: key => tokens.get(key), removeItem: key => tokens.delete(key) }; global.window = { location: { pathname: "/orders", replace: path => redirects.push(path) } };
const authenticated = load("lib/authenticatedApi.ts", { "@/redux/slices/adminslice": { clearUser: () => ({ type: "clear" }) }, "@/redux/store": { store: { dispatch: () => {} }, persistor: { flush: async () => {} } } });
const catalog = load("lib/catalogApi.ts", { "./authenticatedApi": authenticated });
const types = load("types/orders.ts"); const ordersApi = load("lib/ordersApi.ts", { "./authenticatedApi": authenticated, "@/types/orders": types });
const { fulfillmentApi } = load("lib/fulfillmentApi.ts", { "./authenticatedApi": authenticated, "./catalogApi": catalog, "./ordersApi": ordersApi, "@/types/orders": types });
const { pickupFromGoogle } = load("lib/googlePlaces.ts");
let fixture;
before(async () => { fixture = createFulfillmentServer(); await new Promise(resolve => fixture.server.listen(0, "127.0.0.1", resolve)); process.env.NEXT_PUBLIC_BASE_URL = `http://127.0.0.1:${fixture.server.address().port}/dreamplanet/api/v1`; });
beforeEach(() => tokens.set("auth_token", "fulfillment-test-token"));
after(() => new Promise(resolve => fixture.server.close(resolve)));
test("Google selection supplies actual coordinates, street/city/country, optional metadata and a real entered contact", () => {
  const components = [["street_number", "10", "10"], ["route", "Test Street", "Test St"], ["locality", "Lagos", "Lagos"], ["country", "Nigeria", "NG"], ["administrative_area_level_1", "Lagos", "LA"], ["postal_code", "100001", "100001"]].map(([type, longText, shortText]) => ({ types: [type], longText, shortText }));
  const place = { formattedAddress: "10 Test Street, Lagos, Nigeria", addressComponents: components, location: { lat: () => 0, lng: () => 3.4 } };
  const result = pickupFromGoogle(place, { contact_name: "Test Fulfillment" }); assert.equal(result.latitude, 0); assert.equal(result.longitude, 3.4); assert.equal(result.address1, "10 Test Street"); assert.equal(result.city, "Lagos"); assert.equal(result.country_code, "NG"); assert.equal(result.state_code, "LA"); assert.equal(result.zip_code, "100001"); assert.equal(result.contact_name, "Test Fulfillment");
  assert.throws(() => pickupFromGoogle({ ...place, location: undefined }, { contact_name: "Test" })); assert.throws(() => pickupFromGoogle({ ...place, addressComponents: [] }, { contact_name: "Test" }));
});
test("Google Maps loads the renamed browser key and requires GOOGLE_MAPS_API_KEY", async () => {
  const previousWindow = global.window, previousDocument = global.document;
  const previousKey = process.env.GOOGLE_MAPS_API_KEY, previousLegacyKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const library = { AutocompleteSuggestion: {}, AutocompleteSessionToken: class {} };
  let scriptUrl;
  try {
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY = "legacy-test-key";
    delete process.env.GOOGLE_MAPS_API_KEY;
    await assert.rejects(load("lib/googlePlaces.ts").loadGooglePlaces(), /not configured/);
    process.env.GOOGLE_MAPS_API_KEY = "renamed-test-key";
    global.window = {};
    global.document = {
      createElement: () => ({ remove() {} }),
      head: { appendChild(script) {
        scriptUrl = new URL(script.src);
        global.window.google = { maps: { importLibrary: async name => { assert.equal(name, "places"); return library; } } };
        global.window.__dreamplanetPlacesLoaded();
      } },
    };
    assert.equal(await load("lib/googlePlaces.ts").loadGooglePlaces(), library);
    assert.equal(scriptUrl.origin, "https://maps.googleapis.com"); assert.equal(scriptUrl.searchParams.get("key"), "renamed-test-key");
    assert.equal(scriptUrl.searchParams.get("libraries"), "places");
  } finally {
    global.window = previousWindow; global.document = previousDocument;
    if (previousKey === undefined) delete process.env.GOOGLE_MAPS_API_KEY; else process.env.GOOGLE_MAPS_API_KEY = previousKey;
    if (previousLegacyKey === undefined) delete process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY; else process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY = previousLegacyKey;
  }
});
test("detail, shipment queue and activity keep order and shipment IDs distinct and use authenticated JSON", async () => {
  const order = await fulfillmentApi.detail(101); assert.equal(order.id, 101); assert.equal(order.shipment_groups[0].id, 501); assert.equal(order.items[0].size, "M");
  const queue = await fulfillmentApi.orderShipments(101); assert.equal(queue[0].id, 501); assert.deepEqual(queue[0].allowed_actions, ["mark_ready", "cancel"]);
  await fulfillmentApi.activity(101); assert.deepEqual(fixture.requests.at(-1).body, { order_id: 101, page: 1, perPage: 20 });
  assert.equal(fixture.requests[0].headers.authorization, "Bearer fulfillment-test-token"); assert.equal(fixture.requests[0].method, "POST"); assert.deepEqual(fixture.requests[0].body, { order_id: 101 });
});
test("payment and forward status rules prevent skipping payment or reversing readiness", async () => {
  await assert.rejects(fulfillmentApi.status(503, "ready_for_pickup"), error => error.status === 409);
  await fulfillmentApi.status(501, "processing"); const order = await fulfillmentApi.status(501, "ready_for_pickup"); assert.equal(order.status, "ready_for_pickup"); assert.equal(order.current_milestone, "preparing");
  await assert.rejects(fulfillmentApi.status(501, "processing"), error => error.status === 409);
  assert.throws(() => fulfillmentApi.status(501, "delivered"));
});
test("pickup prepare/options/confirm use current provider IDs and preserve accepted addresses", async () => {
  const before = structuredClone(fixture.orders.get(101).shipment_groups[0].pickup_address_snapshot);
  const rates = await fulfillmentApi.prepare(501, "pickup"); assert.equal(rates.rates[0].adjustment, "none");
  const slots = await fulfillmentApi.pickupOptions(501, rates.rates[0].rate_id);
  const result = await fulfillmentApi.confirm(501, { type: "pickup", rate_id: rates.rates[0].rate_id, pickup_option_id: slots.pickup_options[0].option_id }); assert.equal(result.status, "booked");
  assert.deepEqual(fixture.requests.at(-1).body, { shipment_group_id: 501, type: "pickup", rate_id: "fixture-current-rate", pickup_option_id: "fixture-current-slot" }); assert.deepEqual(fixture.orders.get(101).shipment_groups[0].pickup_address_snapshot, before);
  const tracked = await fulfillmentApi.refresh(501); assert.equal(tracked.status, "in_transit"); assert.equal(tracked.tracking.milestones.at(-1).source, "provider");
});
test("drop-off higher fees require buyer approval and never simulate a confirmed booking", async () => {
  await fulfillmentApi.status(502, "ready_for_pickup"); fixture.state.higherRate = true;
  const rates = await fulfillmentApi.prepare(502, "dropoff"); const locations = await fulfillmentApi.dropoffLocations(502, rates.rates[0].rate_id);
  const result = await fulfillmentApi.confirm(502, { type: "dropoff", rate_id: rates.rates[0].rate_id, dropoff_location_id: locations.locations[0].location_id }); assert.equal(result.status, "buyer_approval_required"); assert.equal(result.additional_amount, 2);
  assert.equal(fixture.orders.get(102).requires_shipping_fee_approval, true); assert.equal(fixture.requests.some(request => /approve/.test(request.route)), false); fixture.state.higherRate = false;
});
test("manual handover validates USD fees, records physical transit and confirms delivery through the dedicated route", async () => {
  fixture.orders.get(102).requires_shipping_fee_approval = false; fixture.orders.get(102).shipment_groups[0].status = "ready_for_pickup";
  const fields = { courier_name: "Manual Courier", courier_address: "30 Test Depot", courier_phone_number: "+2348000000000", tracking_number: "manual-reference", shipping_fee: 6, currency: "USD", tracking_url: "https://example.com/track" };
  await assert.rejects(fulfillmentApi.manual(502, { ...fields, shipping_fee: 9 }), error => error.status === 409);
  assert.throws(() => fulfillmentApi.manual(502, { ...fields, currency: "NGN" }));
  const result = await fulfillmentApi.manual(502, fields); assert.equal(result.status, "in_transit"); assert.equal(result.buyer_refund_amount, 2);
  const delivered = await fulfillmentApi.delivered(502); assert.equal(delivered.status, "delivered"); assert.equal(fixture.requests.at(-1).route, "order-shipments/manual-dropoff/confirm-delivery");
});
test("cancellation distinguishes pending, unpaid zero refunds and the actual full paid wallet credit", async () => {
  fixture.state.cancellationPending = true; const pending = await fulfillmentApi.cancel(503, "Buyer abandoned payment"); assert.equal(pending.status, "cancellation_pending"); assert.equal(pending.wallet_refund_amount, undefined);
  fixture.state.cancellationPending = false; const unpaid = await fulfillmentApi.cancel(503, "Buyer abandoned payment"); assert.equal(unpaid.wallet_refund_amount, 0); assert.equal(unpaid.refund_method, null);
  fixture.orders.get(101).shipment_groups[0].status = "processing"; const paid = await fulfillmentApi.cancel(501, "Materials unavailable"); assert.equal(paid.wallet_refund_amount, 65.2); assert.notEqual(paid.wallet_refund_amount, paid.shipping_refund_amount);
  const order = await fulfillmentApi.detail(101); assert.equal(order.refunds[0].reason, "Materials unavailable");
});
test("stale rates, empty choices and business errors retain actionable server data", async () => {
  fixture.orders.get(101).shipment_groups[0].status = "ready_for_pickup"; await fulfillmentApi.prepare(501, "pickup");
  await assert.rejects(fulfillmentApi.pickupOptions(501, "expired-rate"), error => error.status === 409 && error.details.code === "STALE_RATE");
  fixture.state.noOptions = true; assert.equal((await fulfillmentApi.pickupOptions(501, "fixture-current-rate")).pickup_options.length, 0); assert.equal((await fulfillmentApi.dropoffLocations(501, "fixture-current-rate")).locations.length, 0); fixture.state.noOptions = false;
  fixture.state.fail = { status: 500, message: "Provider unavailable", extra: { code: "PROVIDER_FAILURE", errors: [{ path: "rate_id", msg: "Refresh rates" }] } };
  await assert.rejects(fulfillmentApi.prepare(501, "pickup"), error => error.status === 500 && error.message === "Provider unavailable" && error.details.errors[0].path === "rate_id");
});
test("invalid IDs, unsupported status writes and actor overrides never become outgoing fields", async () => {
  const count = fixture.requests.length; await assert.rejects(fulfillmentApi.detail("bad")); assert.throws(() => fulfillmentApi.cancel(501, "")); assert.throws(() => fulfillmentApi.confirm(501, { type: "dropoff", rate_id: "rate" })); assert.equal(fixture.requests.length, count);
  for (const request of fixture.requests) { assert.equal("admin_id" in request.body, false); assert.equal("pickup_address" in request.body, false); assert.equal("package_id" in request.body, false); }
  await assert.rejects(fulfillmentApi.status(504, "ready_for_pickup"), error => error.status === 409);
});
test("401 uses the existing admin logout handler", async () => { tokens.set("auth_token", "bad"); await assert.rejects(fulfillmentApi.detail(101), error => error.status === 401); assert.equal(tokens.has("auth_token"), false); assert.equal(redirects.at(-1), "/login"); });
