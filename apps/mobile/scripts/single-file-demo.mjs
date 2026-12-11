// Builds a single self-contained HTML demo of the phone app (fonts and images inlined),
// shown in a phone frame. Usage: pnpm --filter @twin/mobile demo:web  ->  dist-demo/index.html
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const out = process.argv[2] ?? "dist-web";
const dir = join(out, "_expo/static/js/web");
const entry = readdirSync(dir).find((f) => f.startsWith("entry-") && f.endsWith(".js"));
let js = readFileSync(join(dir, entry), "utf8");
const mime = { png: "image/png", ttf: "font/ttf" };
js = js.replace(/"(\/assets\/[^"]+\.(png|ttf))"/g, (m, p, ext) => {
  const f = join(out, p);
  return existsSync(f) ? `"data:${mime[ext]};base64,${readFileSync(f).toString("base64")}"` : m;
}).replaceAll("</script", "<\\/script");

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Twin phone app demo</title>
<style>
html,body{height:100%;margin:0}
body{background:#ffd84d;background:radial-gradient(120% 90% at 50% 0%,#ffe58a,#ffd84d 60%);font-family:system-ui,-apple-system,"Segoe UI",sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;overflow:auto;padding:16px 0}
.cap{color:#3d3510;font-size:14px;text-align:center;max-width:420px;line-height:1.45;padding:0 16px;margin:0}
.cap b{color:#16161a}
.phone{width:390px;height:800px;max-height:calc(100vh - 100px);border-radius:46px;background:#16161a;padding:12px;box-shadow:0 30px 60px rgba(0,0,0,.25)}
#root{display:flex;height:100%;width:100%;border-radius:35px;overflow:hidden;background:#fff;position:relative}
@media (max-width:440px){body{padding:0}.phone{width:100vw;height:100vh;max-height:none;border-radius:0;padding:0;box-shadow:none}#root{border-radius:0}.cap{display:none}}
</style></head><body>
<p class="cap"><b>Twin phone app, running from the real code.</b> The Expo app from the repo, built for the web. Private mode is on, so everything runs on this page. Sign-in and account connections need the Twin server, so they show an error here.</p>
<div class="phone"><div id="root"></div></div>
<script>try{if(location.pathname!=="/")history.replaceState(null,"","/"+location.search+location.hash)}catch(e){}</script>
<script>${js}</script>
</body></html>`;
mkdirSync("dist-demo", { recursive: true });
writeFileSync("dist-demo/index.html", html);
console.log(`dist-demo/index.html ${(html.length / 1e6).toFixed(1)} MB`);
