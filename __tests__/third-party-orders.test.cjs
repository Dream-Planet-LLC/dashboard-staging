const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), ts = require("typescript");
const { createThirdPartyOrdersServer } = require("./support/third-party-orders-server.cjs");
const root = path.join(__dirname, "..");
function load(file, overrides = {}) {
  const module = { exports: {} };
  const compiled = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
  new Function("require", "module", "exports", compiled)(name => Object.hasOwn(overrides, name) ? overrides[name] : require(name), module, module.exports);
  return module.exports;
}
let token = "third-party-test-token";
const redirects = [];
global.localStorage = { getItem: () => token, removeItem: () => { token = null; } };
global.window = { location: { pathname: "/orders", replace: url => redirects.push(url) } };
const auth = load("lib/authenticatedApi.ts", { "@/redux/slices/adminslice": { clearUser: () => ({ type: "clear" }) }, "@/redux/store": { store: { dispatch: () => {} }, persistor: { flush: async () => {} } } });
const types = load("types/orders.ts");
const orders = load("lib/ordersApi.ts", { "./authenticatedApi": auth, "@/types/orders": types });
const catalog = load("lib/catalogApi.ts", { "./authenticatedApi": auth });
const { fulfillmentApi } = load("lib/fulfillmentApi.ts", { "./authenticatedApi": auth, "./catalogApi": catalog, "./ordersApi": orders, "@/types/orders": types });
const defaults = { search: "", status: "all", category: "all", page: 1 };
let fixture;
before(async () => {
  fixture = createThirdPartyOrdersServer();
  await new Promise(resolve => fixture.server.listen(0, "127.0.0.1", resolve));
  process.env.NEXT_PUBLIC_BASE_URL = `http://127.0.0.1:${fixture.server.address().port}/dreamplanet/api/v1/`;
});
after(async () => { await new Promise(resolve => fixture.server.close(resolve)); });
beforeEach(() => { token = "third-party-test-token"; });

test("documented source lists retain every seller, quantity and accepted line total", async () => {
  for (const source of ["creator", "printful"]) {
    const page = await orders.getOrders(source, defaults);
    assert.equal(page.docs.length, 1); assert.equal(page.docs[0].source, source);
    assert.equal(page.docs[0].amount, 68.5); assert.equal(page.docs[0].paymentSummary.subtotal, 55);
    assert.equal(page.docs[0].items.length, 2);
    assert.equal(page.docs[0].items.find(item => item.name === "Sample T-shirt").quantity, 2);
    assert.equal(page.docs[0].items.find(item => item.name === "Sample T-shirt").price, 40);
    assert.equal(page.docs[0].items.find(item => item.name === "Sample Cap").price, 15);
    assert.equal(page.docs[0].customer.username, "@buyer");
    const sellers = page.docs[0].items.map(item => item.creator).sort();
    assert.deepEqual(sellers, source === "creator" ? ["creator-one", "creator-one"] : ["creator-one", "creator-two"]);
    const request = fixture.requests.at(-1);
    assert.equal(request.method, "POST"); assert.equal(request.headers.authorization, "Bearer third-party-test-token");
    assert.deepEqual(request.body, { fulfillment_source: source, page: 1, perPage: 20 });
  }
});
test("source-wide statistics survive empty search, status, category and page filters", async () => {
  for (const filters of [{ search: "missing" }, { status: "delivered" }, { category: "1" }, { page: 2 }]) {
    const page = await orders.getOrders("printful", { ...defaults, ...filters });
    assert.equal(page.docs.length, 0); assert.equal(page.statistics.total_orders, 1); assert.equal(page.statistics.total_processing_orders, 1);
  }
  const page = await orders.getOrders("printful", { ...defaults, search: " creator-two ", status: "processing" });
  assert.equal(page.docs[0].items.length, 2);
  assert.deepEqual(fixture.requests.at(-1).body, { fulfillment_source: "printful", page: 1, perPage: 20, searchString: "creator-two", status: "processing" });
});
test("deleted sellers and free purchased lines retain null attribution and zero amounts", async () => {
  const line = fixture.samples.printful.list.docs[0].items[0];
  const original = { creator_username: line.creator_username, amount: line.amount };
  try {
    line.creator_username = null; line.amount = 0;
    const page = await orders.getOrders("printful", defaults);
    assert.equal(page.docs[0].items[0].creator, ""); assert.equal(page.docs[0].items[0].price, 0);
    assert.equal(page.docs[0].customer.name, "Test Buyer"); assert.equal(page.docs[0].amount, 68.5);
  } finally { Object.assign(line, original); }
});
test("creator detail preserves purchased IDs and shipment data; Printful detail accepts omitted groups", async () => {
  const creator = await fulfillmentApi.detail("1");
  assert.equal(creator.shipment_groups.length, 1); assert.equal(creator.user_id, 1);
  const printful = await fulfillmentApi.detail("2");
  assert.deepEqual(printful.shipment_groups, []); assert.deepEqual(printful.allowed_actions, []);
  assert.deepEqual(printful.items.map(item => [item.id, item.creator_id, item.store_item_id, item.unit_price, item.quantity, item.line_total]), [[3, 7, 3, 20, 2, 40], [4, 8, 4, 15, 1, 15]]);
  assert.equal(printful.fulfillment_provider, "printful"); assert.equal(printful.payment_summary.total_paid, 68.5);
  assert.deepEqual(fixture.requests.at(-1).body, { order_id: 2 });
  assert.ok(fixture.requests.at(-1).route.endsWith("/admin/orders/get-by-id"));
});
test("missing optional third-party groups do not hide malformed responses or missing DreamPlanet groups", async () => {
  const sample = fixture.samples.printful.detail;
  sample.shipment_groups = null; assert.deepEqual((await fulfillmentApi.detail(2)).shipment_groups, []);
  sample.shipment_groups = {}; await assert.rejects(fulfillmentApi.detail(2), /incomplete order details/);
  delete sample.shipment_groups;
  sample.fulfillment_source = "dreamplanet"; await assert.rejects(fulfillmentApi.detail(2), /incomplete order details/);
  sample.fulfillment_source = "printful";
});
test("invalid IDs and combined sources never reach the API; not-found and server errors stay actionable", async () => {
  const count = fixture.requests.length;
  await assert.rejects(fulfillmentApi.detail("0")); await assert.rejects(fulfillmentApi.detail("2.5"));
  await assert.rejects(orders.getOrders(["creator", "printful"], defaults), orders.OrdersError);
  await assert.rejects(orders.getOrders("third_party", defaults), orders.OrdersError);
  assert.equal(fixture.requests.length, count);
  await assert.rejects(fulfillmentApi.detail(999), error => error.status === 404 && error.message === "Order not found");
  fixture.failNext(500, "Orders unavailable"); await assert.rejects(orders.getOrders("creator", defaults), error => error.status === 500 && error.message === "Orders unavailable");
});
test("expired admin authentication clears the session and redirects on detail reads", async () => {
  fixture.failNext(401, "Admin session expired"); await assert.rejects(fulfillmentApi.detail(2), error => error.status === 401);
  assert.equal(token, null); assert.deepEqual(redirects, ["/login"]);
});
