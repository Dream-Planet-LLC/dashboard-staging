// Isolated HTTP contract fixture. Courier/payment results are simulated; no live provider calls.
const http = require("node:http");
const template = require("./fulfillment-detail.json");
const clone = value => JSON.parse(JSON.stringify(value));
function createFulfillmentServer(token = "fulfillment-test-token") {
  const requests = [];
  const orders = new Map(); const activity = new Map();
  for (const [orderId, shipmentId, source, status] of [[101, 501, "dreamplanet", "processing"], [102, 502, "dreamplanet", "processing"], [103, 503, "dreamplanet", "incoming"], [104, 504, "creator", "processing"], [105, 505, "dreamplanet", "processing"], [106, 506, "dreamplanet", "processing"]]) {
    const order = clone(template); order.id = orderId; order.fulfillment_source = source; order.status = status;
    order.payment_status = status === "incoming" ? "pending" : "paid";
    order.shipment_groups[0].id = shipmentId; order.shipment_groups[0].order_id = orderId; order.shipment_groups[0].status = status; order.shipment_groups[0].fulfillment_source = source;
    order.items.forEach(item => item.order_id = orderId); orders.set(orderId, order); activity.set(orderId, []);
  }
  const state = { higherRate: false, noOptions: false, optionalPickup: false, cancellationPending: false, fail: null };
  const allowed = group => group.fulfillment_source !== "dreamplanet" ? [] : group.status === "incoming" ? ["cancel"] : group.status === "processing" ? ["mark_ready", "cancel"] : ["ready_for_pickup", "prepared", "buyer_approval_required"].includes(group.status) ? ["prepare", "pickup_slots", "dropoff_locations", "confirm", "manual_dropoff", "cancel"] : group.status === "cancellation_pending" ? ["cancel"] : [];
  const summary = group => ["prepared", "booked", "buyer_approval_required", "cancellation_pending"].includes(group.status) ? "ready_for_pickup" : group.status;
  const decorate = order => { order.allowed_actions = allowed(order.shipment_groups[0]); order.status = summary(order.shipment_groups[0]); return order; };
  const paginate = (docs, body) => { const page = body.page || 1, limit = body.perPage || 20, totalPages = Math.ceil(docs.length / limit); return { docs: docs.slice((page - 1) * limit, page * limit), page, limit, totalDocs: docs.length, totalPages, hasNextPage: page < totalPages, hasPrevPage: page > 1 }; };
  const audit = (order, group, event, before) => activity.get(order.id).unshift({ id: activity.get(order.id).length + 1, order_id: order.id, shipment_group_id: group.id, event_type: event, actor_type: "admin", admin_name_snapshot: "Fixture Admin", before_values: { status: before }, after_values: { status: group.status }, createdAt: new Date().toISOString() });
  const server = http.createServer(async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*"); res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type"); res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS"); res.setHeader("Content-Type", "application/json");
    if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }
    let raw = ""; for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : {}; const route = req.url.replace("/dreamplanet/api/v1/admin/", ""); requests.push({ route, body, method: req.method, headers: req.headers });
    const send = (code, value) => { res.writeHead(code); res.end(JSON.stringify(value)); }; const ok = response => send(200, { error: false, message: "Order action completed", response }); const fail = (code, message, extra = {}) => send(code, { error: true, message, ...extra });
    if (req.headers.authorization !== `Bearer ${token}`) { fail(401, "Unauthorized"); return; }
    if (req.method !== "POST" || req.url.includes("?")) { fail(400, "Expected POST JSON"); return; }
    if (state.fail) { const failure = state.fail; state.fail = null; fail(failure.status, failure.message, failure.extra); return; }
    if (route === "get-all-orders") {
      const source = [...orders.values()].filter(order => order.fulfillment_source === body.fulfillment_source).map(decorate);
      const statistics = { total_orders: source.length }; for (const value of ["incoming", "processing", "ready_for_pickup", "in_transit", "delivered", "cancelled"]) statistics[`total_${value}_orders`] = source.filter(order => order.status === value).length;
      const rows = source.filter(order => !body.status || order.status === body.status).map(order => ({ order_id: order.id, amount_spent: order.payment_summary.total_paid, no_of_stores_ordered_from: 2, date: order.createdAt, status: order.status, fulfillment_source: order.fulfillment_source, buyer: { name: "Fixture Buyer" }, items: order.items.map(item => ({ name: item.item_title, image: item.image, amount: item.line_total, quantity: item.quantity, category: item.category, status: order.status })), payment_summary: { subtotal: 52, shipping_fee: 8, total_paid: 65.2 } })); ok({ ...paginate(rows, body), statistics }); return;
    }
    if (route === "order-shipments/get-all") { const rows = [...orders.values()].filter(order => order.fulfillment_source === "dreamplanet" && (!body.order_id || order.id === body.order_id)).flatMap(order => order.shipment_groups.map(group => ({ ...group, order_status: summary(group), allowed_actions: allowed(group) }))).filter(group => !body.status || group.order_status === body.status); ok(paginate(rows, body)); return; }
    if (route === "orders/get-by-id" || route === "orders/activity") { const order = orders.get(body.order_id); if (!order) { fail(404, "Order not found"); return; } ok(route.endsWith("activity") ? paginate(activity.get(order.id), body) : decorate(order)); return; }
    const order = [...orders.values()].find(order => order.shipment_groups.some(group => group.id === body.shipment_group_id));
    const group = order?.shipment_groups.find(group => group.id === body.shipment_group_id);
    if (!order || !group) { fail(404, "DreamPlanet shipment not found"); return; }
    if (group.fulfillment_source !== "dreamplanet") { fail(409, "This source is read-only"); return; }
    const before = group.status;
    if (route === "order-shipments/update-status") {
      if (!["processing", "ready_for_pickup"].includes(body.status)) { fail(400, "Invalid write status"); return; }
      if (order.payment_status !== "paid" || !["processing", "ready_for_pickup"].includes(group.status) || group.status === "ready_for_pickup" && body.status === "processing") { fail(409, "Status cannot move backwards or bypass payment"); return; }
      group.status = body.status; if (body.status === "ready_for_pickup") group.ready_at = new Date().toISOString(); audit(order, group, body.status, before); ok(decorate(order)); return;
    }
    if (route === "order-shipments/prepare") {
      if (!allowed(group).includes("prepare")) { fail(409, "Shipment must be ready"); return; }
      group.status = "prepared"; group.handover_type = body.type; audit(order, group, "shipping_prepared", before);
      ok({ shipment_group_id: group.id, provider: "terminal_africa", type: body.type, rates: [{ rate_id: "fixture-current-rate", courier_name: "Fixture Courier", service_name: "Standard", checkout_selected: true, checkout_shipping_fee: 8, current_shipping_fee: state.higherRate ? 10 : 8, difference: state.higherRate ? 2 : 0, adjustment: state.higherRate ? "additional_charge" : "none", currency: "USD", estimated_delivery_min_days: 2, estimated_delivery_max_days: 4 }] }); return;
    }
    if (route.endsWith("pickup-slots") || route.endsWith("dropoff-locations") || route.endsWith("confirm")) {
      if (body.rate_id !== "fixture-current-rate") { fail(409, "The rate expired. Prepare again", { code: "STALE_RATE" }); return; }
      if (route.endsWith("pickup-slots")) { ok({ provider: "terminal_africa", selection_required: !state.optionalPickup, pickup_options: state.noOptions ? [] : [{ option_id: "fixture-current-slot", label: "Tomorrow morning" }] }); return; }
      if (route.endsWith("dropoff-locations")) { ok({ provider: "terminal_africa", locations: state.noOptions ? [] : [{ location_id: "fixture-current-depot", name: "Fixture Depot", address: "30 Test Street" }] }); return; }
      if (body.type !== group.handover_type) { fail(409, "Prepare again after changing handover type"); return; }
      if (body.type === "pickup" && !state.optionalPickup && body.pickup_option_id !== "fixture-current-slot" || body.type === "dropoff" && body.dropoff_location_id !== "fixture-current-depot") { fail(400, "Choose a returned courier option"); return; }
      if (state.higherRate) { group.status = "buyer_approval_required"; order.requires_shipping_fee_approval = true; order.order_approvals = [{ id: 77, status: "pending", additional_amount: 2 }]; ok({ status: "buyer_approval_required", approval_id: 77, checkout_shipping_fee: 8, current_shipping_fee: 10, additional_amount: 2, currency: "USD" }); return; }
      group.status = "booked"; group.external_shipment_id = "fixture-booking"; group.courier = { name: "Fixture Courier" }; audit(order, group, "booked", before); ok({ status: "booked", currency: "USD", amount_refunded: 0 }); return;
    }
    if (route === "order-shipments/refresh") { group.status = "in_transit"; order.current_milestone = "in_transit"; order.tracking.milestones.push({ id: 3, milestone: "in_transit", occurred_at: new Date().toISOString(), source: "provider", is_inferred: false }); audit(order, group, "tracking_refreshed", before); ok(decorate(order)); return; }
    if (route === "order-shipments/manual-dropoff") {
      if (!allowed(group).includes("manual_dropoff") || body.shipping_fee > 8) { fail(409, "Invalid manual handover"); return; }
      group.status = "in_transit"; group.handover_type = "manual_dropoff"; group.provider_key = "manual"; group.external_tracking_number = body.tracking_number; group.external_tracking_url = body.tracking_url || null; group.courier = { name: body.courier_name, address: body.courier_address, phone_number: body.courier_phone_number }; audit(order, group, "manual_handover", before); ok({ status: "in_transit", shipment_group_id: group.id, buyer_refund_amount: 8 - body.shipping_fee, currency: "USD" }); return;
    }
    if (route === "order-shipments/manual-dropoff/confirm-delivery") { if (group.handover_type !== "manual_dropoff" || !["in_transit", "delivered"].includes(group.status)) { fail(409, "Not an in-transit manual shipment"); return; } group.status = "delivered"; audit(order, group, "delivered", before); ok({ status: "delivered", shipment_group_id: group.id }); return; }
    if (route === "order-shipments/cancel") {
      if (!allowed(group).includes("cancel") || !body.reason) { fail(409, "A handed-over shipment cannot be cancelled"); return; }
      group.status = state.cancellationPending ? "cancellation_pending" : "cancelled"; audit(order, group, group.status, before);
      if (state.cancellationPending) { ok({ status: "cancellation_pending", shipment_group_id: group.id }); return; }
      const amount = order.payment_status === "paid" ? 65.2 : 0; order.refunds = amount ? [{ id: 1, amount: "65.20", currency: "USD", method: "wallet", status: "successful", reason: body.reason }] : [];
      ok({ status: "cancelled", shipment_group_id: group.id, wallet_refund_amount: amount, shipping_refund_amount: 8, currency: "USD", refund_method: amount ? "wallet" : null }); return;
    }
    fail(404, "Unknown fixture route");
  });
  return { server, orders, requests, state };
}
module.exports = { createFulfillmentServer };
