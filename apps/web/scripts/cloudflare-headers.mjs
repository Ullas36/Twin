// Writes out/_headers for Cloudflare Pages from the same header list next.config uses.
import { writeFileSync } from "node:fs";
import { securityHeaders } from "../security-headers.mjs";

const lines = ["/*", ...securityHeaders().map((h) => `  ${h.key}: ${h.value}`),
  "", "/_next/static/*", "  Cache-Control: public, max-age=31536000, immutable", ""];
writeFileSync("out/_headers", lines.join("\n"));
console.log("wrote out/_headers");
