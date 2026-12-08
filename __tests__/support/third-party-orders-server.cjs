const http = require("node:http");
const samples = Object.fromEntries(["creator", "printful"].map(source => [source, {
  list: require(`./third-party-${source}-list.json`).response,
  detail: require(`./third-party-${source}-detail.json`).response,
}]));
const clone = value => JSON.parse(JSON.stringify(value));
function createThirdPartyOrdersServer() {
  const requests = [];
  let failure;
  const server = http.createServer(async (request, response) => {
    response.setHeader("Access-Control-Allow-Origin", "*");
    response.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
    response.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    response.setHeader("Content-Type", "application/json");
    if (request.method === "OPTIONS") { response.end(); return; }
    const route = new URL(request.url, "http://fixture.local").pathname;
    if (route === "/qa/requests") { response.end(JSON.stringify(requests.map(({ route, body }) => ({ route, body })))); return; }
    let raw = ""; for await (const chunk of request) raw += chunk;
    const body = JSON.parse(raw || "{}");
    requests.push({ route, body, method: request.method, headers: request.headers });
    const send = (status, payload) => { response.writeHead(status); response.end(JSON.stringify(payload)); };
    const ok = payload => send(200, { error: false, message: "", response: payload });
    if (request.headers.authorization !== "Bearer third-party-test-token") { send(401, { error: true, message: "Admin session expired" }); return; }
    if (failure) { const next = failure; failure = undefined; send(next.status, { error: true, message: next.message }); return; }
    if (route.endsWith("/categories/admin/get-all")) { ok({ docs: [], page: 1, limit: 100, totalDocs: 0, totalPages: 0, hasPrevPage: false, hasNextPage: false }); return; }
    if (route.endsWith("/admin/get-all-orders")) {
      const sample = samples[body.fulfillment_source]?.list;
      const statistics = sample?.statistics || Object.fromEntries(["total", "total_incoming", "total_processing", "total_ready_for_pickup", "total_in_transit", "total_delivered", "total_cancelled"].map(key => [key + "_orders", 0]));
      const search = (body.searchString || "").toLowerCase();
      const rows = (sample?.docs || []).filter(row => (!body.status || row.status === body.status) && (!body.category_id || row.items.some(item => (item.category || []).some(category => category.id === body.category_id))) && (!search || `#${row.order_id} ${row.buyer.name} ${row.buyer.username} ${row.items.map(item => item.name + " " + item.creator_username).join(" ")}`.toLowerCase().includes(search)));
      const page = body.page || 1, limit = body.perPage || 20, totalPages = Math.ceil(rows.length / limit);
      ok({ docs: rows.slice((page - 1) * limit, page * limit), statistics, page, limit, totalDocs: rows.length, totalPages, offset: (page - 1) * limit, pagingCounter: (page - 1) * limit + 1, hasNextPage: page < totalPages, hasPrevPage: page > 1, nextPage: page < totalPages ? page + 1 : null, prevPage: page > 1 ? page - 1 : null }); return;
    }
    if (route.endsWith("/admin/orders/get-by-id")) {
      if (!Number.isInteger(body.order_id) || body.order_id < 1) { send(400, { error: true, message: "Invalid order_id" }); return; }
      const detail = Object.values(samples).find(sample => sample.detail.id === body.order_id)?.detail;
      if (!detail) { send(404, { error: true, message: "Order not found" }); return; }
      ok(clone(detail)); return;
    }
    send(404, { error: true, message: "This third-party fixture supports only list and detail reads" });
  });
  return { server, requests, samples, failNext: (status, message) => { failure = { status, message }; } };
}
module.exports = { createThirdPartyOrdersServer };
