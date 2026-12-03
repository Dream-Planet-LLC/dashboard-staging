// Isolated local preview: no real backend credentials or production writes.
const http = require("node:http");
const path = require("node:path");
process.env.NEXT_PUBLIC_BASE_URL = "http://127.0.0.1:5019/dreamplanet/api/v1";
const next = require("next");
const app = next({ dev: true, dir: path.join(__dirname, "../.."), conf: { distDir: ".next-catalog-check", images: { domains: ["s3-alpha-sig.figma.com", "res.cloudinary.com"] } } });
app.prepare().then(() => {
  http.createServer(app.getRequestHandler()).listen(3019, "127.0.0.1", () => console.log("Catalog verification preview: http://127.0.0.1:3019/login"));
}).catch(error => { console.error(error); process.exitCode = 1; });
