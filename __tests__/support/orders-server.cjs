const http = require("node:http");

const statuses = ["processing", "incoming", "ready_for_pickup", "in_transit", "delivered", "cancelled"];
const recipient = { contact_name: "Fixture Buyer", address1: "20 Test Street", city: "Lagos", country_code: "NG", phone_number: "+2348000000000", email: "buyer@example.com" };
function createOrdersServer(fallback) {
  const requests = [];
  let failure = null;
  const docs = [ ...Array.from({ length: 23 }, (_, i) => ["dreamplanet", i, 100 + i]), ...Array.from({ length: 21 }, (_, i) => ["creator", i, 200 + i]), ["digital", 0, 300], ["digital", 1, 301] ].map(([source, index, id]) => ({
    order_id: id, fulfillment_source: source, status: statuses[index % statuses.length], amount_spent: "20.50", no_of_stores_ordered_from: 1,
    items_status_summary: "0/2 delivered", date: new Date(Date.UTC(2026, 11, 7, 10, 0, 0) - index * 60000).toISOString(),
    buyer: { name: "Fixture Buyer", username: "fixture-buyer", image: null, subscription_type: null, verification_type: null }, shipping_address: null,
    items: [
      { name: index === 0 ? "Dashboard Shirt 50%_ edition\\one" : `${source} product ${index}`, image: "/images/shipping/hoodie.jpg", amount: 10.25, quantity: 1, creator_username: "fixture-creator", status: statuses[index % statuses.length], category: source === "dreamplanet" ? [{ id: 1, name: "Purchased Clothing" }] : [], catalog_listing_id: 1, catalog_variant_id: "fixture-uuid", date_ordered: "2026-12-07T10:00:00Z" },
      { name: "Second purchased item", image: null, amount: 10.25, quantity: 1, creator_username: "second-creator", status: "incoming", category: source === "dreamplanet" && index === 0 ? [{ id: 9, name: "Deleted historical collection" }] : [], catalog_listing_id: 2, catalog_variant_id: null },
    ],
    payment_summary: { subtotal: 20.5, shipping_fee: 0, total_paid: 20.5 },
    order: { id, subtotal: "20.50", shipping_fee: "0.00", total_amount: "20.50", paid_at: null, accepted_at: null, order_fees: null, payment_method: "wallet", payment_status: "paid", tracking_number: null, tracking_url: null, createdAt: "2026-12-07T10:00:00Z" },
    shipment: source === "digital" ? null : { id, status: statuses[index % statuses.length], currency: "USD", provider_key: "terminal_africa", ready_at: index === 2 ? "2026-12-07T11:00:00Z" : null, prepared_at: null, booked_at: null, cancelled_at: null, external_shipment_id: null, external_tracking_number: index === 0 ? "FIXTURE-TRACK-100" : null, external_tracking_url: index === 0 ? "https://example.com/fixture-tracking" : null, pickup_address_snapshot: { contact_name: "DreamPlanet Fixture", address1: "10 Test Street", city: "Lagos", country_code: "NG" }, delivery_address_snapshot: recipient, selected_rate: {}, provider_payload: null },
    allowed_actions: ["mark_ready", "cancel"],
  }));
  const server = http.createServer((request, response) => {
    const route = new URL(request.url, "http://fixture.local").pathname;
    if (route === "/qa/requests") { response.setHeader("Content-Type", "application/json"); response.end(JSON.stringify(requests.map(({ body, route }) => ({ body, route })))); return; }
    if (route === "/qa/fail-next") { failure = { status: 400, message: "Fixture backend validation message" }; response.end("ok"); return; }
    if (request.method !== "POST" || !route.endsWith("/admin/get-all-orders") && !route.endsWith("/categories/admin/get-all")) {
      if (fallback) return fallback(request, response);
      response.writeHead(404); response.end(); return;
    }
    let raw = "";
    request.on("data", chunk => raw += chunk);
    request.on("end", () => {
      const body = JSON.parse(raw || "{}");
      requests.push({ method: request.method, route, body, headers: request.headers });
      response.setHeader("Content-Type", "application/json");
      if (route.endsWith("/categories/admin/get-all")) { response.end(JSON.stringify({ error: false, response: { docs: [{ id: 1, name: "Renamed Clothing", image_url: "https://example.com/category.jpg", status: "published", listings_count: 1, created_by: 1, createdAt: "2026-12-07T10:00:00Z" }], page: 1, limit: 100, totalDocs: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false, nextPage: null, prevPage: null } })); return; }
      if (failure) { const current = failure; failure = null; response.writeHead(current.status); response.end(JSON.stringify({ error: true, message: current.message })); return; }
      const sourceRows = docs.filter(row => !body.fulfillment_source || row.fulfillment_source === body.fulfillment_source);
      const statistics = { total_orders: sourceRows.length };
      for (const status of statuses) statistics[`total_${status === "ready_for_pickup" ? "ready_for_pickup" : status}_orders`] = sourceRows.filter(row => row.status === status).length;
      const search = (body.searchString || "").toLowerCase();
      const rows = sourceRows.filter(row => (!body.status || row.status === body.status) && (!body.category_id || row.items.some(item => item.category.some(category => category.id === body.category_id))) && (!search || `${row.order_id} #${row.order_id} ${row.buyer.name} ${row.buyer.username} ${row.items.map(item => item.name + " " + item.creator_username).join(" ")}`.toLowerCase().includes(search)));
      const page = body.page || 1, limit = body.perPage || 20, totalPages = Math.ceil(rows.length / limit);
      response.end(JSON.stringify({ error: false, message: "", response: { docs: rows.slice((page - 1) * limit, page * limit), page, limit, totalDocs: rows.length, totalPages, hasPrevPage: page > 1, hasNextPage: page < totalPages, prevPage: page > 1 ? page - 1 : null, nextPage: page < totalPages ? page + 1 : null, offset: (page - 1) * limit, pagingCounter: (page - 1) * limit + 1, statistics } }));
    });
  });
  return { server, requests, docs, failNext: (status, message) => { failure = { status, message }; } };
}
module.exports = { createOrdersServer };
