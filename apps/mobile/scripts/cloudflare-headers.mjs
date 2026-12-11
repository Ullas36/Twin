// Writes <dir>/_headers for the phone app's web build on Cloudflare Pages,
// reusing the web app's header list so both sites get the same protection.
import { writeFileSync } from "node:fs";
import { securityHeaders } from "../../web/security-headers.mjs";

const dir = process.argv[2] ?? "dist-web";
const env = { NEXT_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL, NEXT_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL };
const lines = ["/*", ...securityHeaders(env).map((h) => `  ${h.key}: ${h.value}`),
  "", "/_expo/static/*", "  Cache-Control: public, max-age=31536000, immutable", ""];
writeFileSync(`${dir}/_headers`, lines.join("\n"));
// Single-page app: every route serves index.html.
writeFileSync(`${dir}/_redirects`, "/*    /index.html   200\n");
console.log(`wrote ${dir}/_headers and _redirects`);
