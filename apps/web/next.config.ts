import type { NextConfig } from "next";
import { securityHeaders } from "./security-headers.mjs";

/**
 * Two build targets:
 * - STATIC_EXPORT=1: plain files for Cloudflare Pages (free, global CDN). Headers come from `out/_headers`.
 * - default: a standalone Node server for Docker / Kubernetes, headers set here.
 */
const staticExport = process.env.STATIC_EXPORT === "1";

const config: NextConfig = staticExport
  ? { output: "export", trailingSlash: true, images: { unoptimized: true }, poweredByHeader: false }
  : {
      output: "standalone",
      poweredByHeader: false,
      async headers() {
        return [{ source: "/(.*)", headers: securityHeaders() }];
      },
    };

export default config;
