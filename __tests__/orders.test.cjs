const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const { createOrdersServer } = require("./support/orders-server.cjs");
const root = path.join(__dirname, "..");
function loadTs(file, overrides = {}) {
  const module = { exports: {} };
  const compiled = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
  new Function("require", "module", "exports", compiled)(name => Object.hasOwn(overrides, name) ? overrides[name] : require(name), module, module.exports);
  return module.exports;
}
let token = "orders-fixture-token";
const redirects = [], dispatched = [];
global.localStorage = { getItem: () => token, removeItem: () => { token = null; } };
global.window = { location: { pathname: "/orders", replace: url => redirects.push(url) } };
const auth = loadTs("lib/authenticatedApi.ts", { "@/redux/slices/adminslice": { clearUser: () => ({ type: "clear" }) }, "@/redux/store": { store: { dispatch: action => dispatched.push(action) }, persistor: { flush: async () => {} } } });
const types = loadTs("types/orders.ts");
const { getOrders, ordersBody, mapOrder, OrdersError, orderMoney } = loadTs("lib/ordersApi.ts", { "./authenticatedApi": auth, "@/types/orders": types });
const defaults = { search: "", status: "all", category: "all", page: 1 };
let fixture;
before(async () => {
  fixture = createOrdersServer();
  await new Promise(resolve => fixture.server.listen(0, "127.0.0.1", resolve));
  process.env.NEXT_PUBLIC_BASE_URL = `http://127.0.0.1:${fixture.server.address().port}/dreamplanet/api/v1/`;
});
after(async () => { await new Promise(resolve => fixture.server.close(resolve)); });
beforeEach(() => { token = "orders-fixture-token"; });

test("orders use the existing admin session and documented POST envelope", async () => {
  const data = await getOrders("dreamplanet", defaults);
  assert.equal(data.docs.length, 20); assert.equal(data.totalDocs, 23); assert.equal(data.statistics.total_orders, 23);
  assert.equal(data.hasNextPage, true); assert.equal(data.prevPage, null);
  const request = fixture.requests.at(-1);
  assert.equal(request.route, "/dreamplanet/api/v1/admin/get-all-orders"); assert.equal(request.method, "POST");
  assert.equal(request.headers.authorization, "Bearer orders-fixture-token"); assert.match(request.headers["content-type"], /application\/json/);
  assert.deepEqual(request.body, { fulfillment_source: "dreamplanet", page: 1, perPage: 20 });
});
test("combined numeric category, literal search and status return a complete historical order without narrowing cards", async () => {
  const data = await getOrders("dreamplanet", { ...defaults, search: "  50%_ edition\\one  ", status: "processing", category: "9" });
  assert.equal(data.totalDocs, 1); assert.equal(data.docs[0].items.length, 2);
  assert.equal(data.docs[0].items[1].categories[0].name, "Deleted historical collection");
  assert.equal(data.statistics.total_orders, 23); assert.equal(data.statistics.total_processing_orders, 4);
  assert.deepEqual(fixture.requests.at(-1).body, { fulfillment_source: "dreamplanet", page: 1, perPage: 20, status: "processing", searchString: "50%_ edition\\one", category_id: 9 });
});
test("all six statuses remain distinct and server pagination keeps totals and source-wide statistics", async () => {
  for (const status of types.orderStatuses) {
    const data = await getOrders("dreamplanet", { ...defaults, status });
    assert.ok(data.docs.length > 0); assert.ok(data.docs.every(order => order.status === status));
    assert.equal(data.statistics.total_orders, 23); assert.equal(fixture.requests.at(-1).body.status, status);
  }
  const data = await getOrders("dreamplanet", { ...defaults, page: 2 });
  assert.equal(data.docs.length, 3); assert.equal(data.totalDocs, 23); assert.equal(data.offset, 20); assert.equal(data.nextPage, null);
  const beyond = await getOrders("dreamplanet", { ...defaults, page: 9 });
  assert.equal(beyond.docs.length, 0); assert.equal(beyond.totalDocs, 23); assert.equal(beyond.statistics.total_orders, 23);
});
test("each third-party source is isolated; empty searches and empty sources have different counters", async () => {
  for (const [source, count] of [["creator", 21], ["digital", 2], ["printful", 0]]) {
    const data = await getOrders(source, defaults); assert.equal(data.statistics.total_orders, count); assert.ok(data.docs.every(order => order.source === source));
  }
  const data = await getOrders("creator", { ...defaults, search: "no matches", category: "1" });
  assert.equal(data.docs.length, 0); assert.equal(data.totalPages, 0); assert.equal(data.statistics.total_orders, 21);
});
test("mapping retains null metadata, decimal strings, zero shipping and whole snapshots", () => {
  const dto = fixture.docs[0], mapped = mapOrder(dto);
  assert.equal(mapped.amount, 20.5); assert.equal(mapped.paymentSummary.shippingFee, 0); assert.equal(mapped.paymentSummary.totalPaid, 20.5);
  assert.match(mapped.shippingAddress, /20 Test Street, Lagos, NG/); assert.equal(mapped.recipient.email, "buyer@example.com");
  assert.equal(mapped.raw, dto); assert.equal(mapped.shipment.provider_payload, null); assert.deepEqual(mapped.raw.allowed_actions, ["mark_ready", "cancel"]);
  const missing = mapOrder({ ...dto, shipment: null, payment_summary: null, order: { subtotal: "0.00", total_amount: "100.00", payment_status: "unpaid" }, shipping_address: { delivery_address: { formatted_address: "Legacy saved address" } } });
  assert.equal(missing.paymentSummary.subtotal, 0); assert.equal(missing.paymentSummary.totalPaid, null); assert.equal(missing.shippingAddress, "Legacy saved address"); assert.equal(orderMoney(null), "—");
});
test("invalid filters are rejected before requests, and blank filters are omitted", async () => {
  const count = fixture.requests.length;
  for (const category of ["0", "1.5", "2147483648", "null", "undefined", "abc"]) await assert.rejects(getOrders("dreamplanet", { ...defaults, category }), OrdersError);
  for (const status of ["pending", "SHIPPED"]) await assert.rejects(getOrders("dreamplanet", { ...defaults, status }), OrdersError);
  await assert.rejects(getOrders("third_party", defaults), OrdersError);
  await assert.rejects(getOrders("dreamplanet", { ...defaults, search: "a".repeat(201) }), OrdersError);
  assert.equal(fixture.requests.length, count);
  assert.deepEqual(ordersBody("creator", { ...defaults, search: "   " }), { fulfillment_source: "creator", page: 1, perPage: 20 });
});
test("backend validation and server errors keep their message without fabricated statistics", async () => {
  fixture.failNext(400, "Invalid category from backend"); await assert.rejects(getOrders("creator", defaults), error => error instanceof OrdersError && error.status === 400 && error.message === "Invalid category from backend");
  fixture.failNext(500, "Fixture unavailable"); await assert.rejects(getOrders("creator", defaults), error => error.status === 500 && error.message === "Fixture unavailable");
});
test("401 uses the existing session-clearing and login redirect handler", async () => {
  fixture.failNext(401, "Admin session expired"); await assert.rejects(getOrders("dreamplanet", defaults), error => error.status === 401);
  assert.equal(token, null); assert.deepEqual(redirects, ["/login"]); assert.deepEqual(dispatched, [{ type: "clear" }]);
});
