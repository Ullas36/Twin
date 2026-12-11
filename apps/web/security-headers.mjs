// One source of truth for the web app's security headers, used by next.config (server
// deploys) and by scripts/cloudflare-headers.mjs (static deploys on Cloudflare Pages).
export function securityHeaders(env = process.env) {
  const api = env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";
  const supabase = env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const csp = [
    "default-src 'self'",
    `connect-src 'self' ${api} ${supabase}`.trim(),
    "img-src 'self' data:",
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    // Next.js inlines small bootstrap scripts in static pages.
    "script-src 'self' 'unsafe-inline'",
    "frame-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
  return [
    { key: "Content-Security-Policy", value: csp },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
}
