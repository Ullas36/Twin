// Tiny static server for the persona agents. It applies the site's own Cloudflare
// _headers and _redirects files, so the agents run under the real production CSP.
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";

const [dir, port] = [resolve(process.argv[2]), Number(process.argv[3])];
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".svg": "image/svg+xml", ".ttf": "font/ttf", ".woff2": "font/woff2", ".txt": "text/plain", ".ico": "image/x-icon" };

const headers = {};
if (existsSync(join(dir, "_headers"))) {
  let block = null;
  for (const line of readFileSync(join(dir, "_headers"), "utf8").split("\n")) {
    if (line.startsWith("/*")) block = headers;
    else if (!line.trim() || !line.startsWith(" ")) block = null;
    else if (block) { const i = line.indexOf(":"); block[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
  }
}
// The local stack is plain http, so drop the https-only directive.
if (headers["Content-Security-Policy"]) headers["Content-Security-Policy"] = headers["Content-Security-Policy"].replace(/;\s*upgrade-insecure-requests/, "");
const spa = existsSync(join(dir, "_redirects"));

function pick(urlPath) {
  const p = normalize(decodeURIComponent(urlPath.split("?")[0])).replace(/^(\.\.[/\\])+/, "");
  const f = join(dir, p);
  if (!f.startsWith(dir)) return null;
  for (const c of [f, join(f, "index.html"), f + ".html"]) if (existsSync(c) && statSync(c).isFile()) return c;
  return spa ? join(dir, "index.html") : null;
}

createServer((req, res) => {
  const f = pick(req.url ?? "/");
  if (!f) { res.writeHead(404, headers).end("not found"); return; }
  res.writeHead(200, { ...headers, "content-type": TYPES[extname(f)] ?? "application/octet-stream" });
  res.end(readFileSync(f));
}).listen(port, () => console.log(`serving ${dir} on ${port}`));
