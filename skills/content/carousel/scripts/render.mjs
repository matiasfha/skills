#!/usr/bin/env node
// render.mjs — slides.json -> 1080x1350 JPGs, using the brand in content-kit/.
//   node render.mjs <slides.json> [outDir]
// Needs: npm i playwright && npx playwright install chromium   (or set CHROME_PATH)
// Exits 1 if any slide overflows.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { loadKit, kitFile } from "./kit.mjs";

const [, , file, out = "out/carousel"] = process.argv;
if (!file) {
  console.error("Usage: node render.mjs <slides.json> [outDir]");
  process.exit(1);
}
const require = createRequire(path.join(process.cwd(), "noop.js"));
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  console.error("Playwright is missing. In this folder run: npm i playwright && npx playwright install chromium");
  process.exit(1);
}
const data = JSON.parse(fs.readFileSync(file, "utf8"));
const kit = loadKit(path.dirname(path.resolve(file)));
const B = { ...kit.brand, ...data.brand };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const dataUrl = (p, type) => `data:${type};base64,${fs.readFileSync(p).toString("base64")}`;
const faces = (B.fontFiles || [])
  .map(({ family, weight = 400, file }) => {
    const p = kitFile(kit, file);
    if (!p) throw new Error(`Font file not found in content-kit: ${file}`);
    return `@font-face{font-family:"${family}";font-weight:${weight};src:url(${dataUrl(p, "font/woff2")})}`;
  })
  .join("");
const logo = kitFile(kit, B.logo);
const mime = logo && ({ ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml" })[path.extname(logo).toLowerCase()];

const body = {
  cover: (s) => `<h1>${esc(s.title)}${s.accent ? ` <em>${esc(s.accent)}</em>` : ""}</h1><p>${esc(s.text)}</p>`,
  text: (s) => `<h2>${esc(s.title)}</h2><p>${esc(s.text)}</p>`,
  list: (s) => `<h2>${esc(s.title)}</h2><ul>${(s.items || []).map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`,
  code: (s) => `<h2>${esc(s.title)}</h2><pre>${esc((s.lines || []).join("\n"))}</pre>${s.text ? `<p>${esc(s.text)}</p>` : ""}`,
  cta: (s) => `<h2>${esc(s.title)}</h2><p>${esc(s.text)}</p><div class="button">${esc(s.button)}</div>`,
};

const page = (s, i, n) => {
  if (!body[s.type]) throw new Error(`Unknown slide type "${s.type}"`);
  return `<!doctype html><html lang="${esc(kit.language)}"><meta charset="utf-8"><style>${faces}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1350px;overflow:hidden;background:${B.ground};color:${B.ink};font-family:"${B.fontBody}",system-ui,sans-serif;padding:80px 90px;display:flex;flex-direction:column}
header{display:flex;align-items:center;gap:18px;height:60px;font-size:34px;font-weight:600}
header img{width:60px;height:60px;border-radius:50%}
header .next{margin-left:auto;color:${B.accent};font-size:48px}
main{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;gap:44px;overflow:hidden;overflow-wrap:break-word}
h1,h2{font-family:"${B.fontDisplay}",system-ui,sans-serif;font-weight:900;line-height:1.08;letter-spacing:-.02em}
h1{font-size:112px}h2{font-size:84px}em{font-style:normal;color:${B.accent}}
p,li{font-size:44px;line-height:1.4;color:${B.inkDim}}
ul{list-style:none;display:flex;flex-direction:column;gap:22px}
li{background:${B.panel};border:2px solid ${B.line};border-radius:20px;padding:24px 32px;color:${B.ink}}
pre{background:${B.codeBg};color:${B.codeInk};border:2px solid ${B.line};border-radius:20px;padding:36px;font:34px/1.55 "${B.fontMono}",ui-monospace,monospace;white-space:pre-wrap}
.button{align-self:flex-start;background:${B.accent};color:${B.ground};font-size:44px;font-weight:700;padding:28px 44px;border-radius:14px}
</style><body>
<header>${logo && B.badge !== false ? `<img src="${dataUrl(logo, mime || "image/png")}" alt="">` : ""}<span>${esc(B.name)}</span>${i < n - 1 ? '<span class="next">→</span>' : ""}</header>
<main>${body[s.type](s)}</main></body></html>`;
};

fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const tab = await browser.newPage({ viewport: { width: 1080, height: 1350 }, javaScriptEnabled: true });
let bad = 0;
for (const [i, s] of data.slides.entries()) {
  const html = path.resolve(out, `slide-${String(i + 1).padStart(2, "0")}.html`);
  fs.writeFileSync(html, page(s, i, data.slides.length));
  await tab.goto(pathToFileURL(html).href);
  await tab.evaluate(() => document.fonts.ready);
  const over = await tab.evaluate(() => {
    const m = document.querySelector("main");
    return m.scrollHeight > m.clientHeight + 1 || m.scrollWidth > m.clientWidth + 1;
  });
  if (over) {
    bad++;
    console.error(`✗ slide ${i + 1} overflows: shorten it`);
  }
  await tab.screenshot({ path: html.replace(/html$/, "jpg"), type: "jpeg", quality: 92 });
}
await browser.close();
console.log(`${data.slides.length} slides → ${out}${bad ? `, ${bad} overflow` : ""}`);
process.exit(bad ? 1 : 0);
