#!/usr/bin/env node
// results.mjs — CSV of your published pieces -> Markdown comparison. Node 22+, no dependencies.
//   node results.mjs <metrics.csv> [--out results.md]
// Columns: title,platform,format (required); published,views,likes,comments,shares,saves,clicks,tag
// An empty cell is "no data", never zero.
import fs from "node:fs";

const args = process.argv.slice(2);
const oi = args.indexOf("--out");
const out = oi >= 0 ? args.splice(oi, 2)[1] : null;
if (!args[0]) {
  console.error("Usage: node results.mjs <metrics.csv> [--out results.md]");
  process.exit(1);
}

function parse(text) {
  const rows = [[""]];
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i], row = rows[rows.length - 1];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') row[row.length - 1] += src[++i];
      else if (c === '"') quoted = false;
      else row[row.length - 1] += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") row.push("");
    else if (c === "\n") rows.push([""]);
    else if (c !== "\r") row[row.length - 1] += c;
  }
  const [head, ...body] = rows.filter((r) => r.some((v) => v.trim()));
  const keys = head.map((h) => h.trim().toLowerCase());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()])));
}

const num = (v) => {
  if (v === undefined || v === "") return null;
  if (!/^\d+(\.\d+)?$/.test(v)) throw new Error(`Not a plain number: "${v}" (write 1200, not 1,200 or 1.2k)`);
  return Number(v);
};
const median = (xs) => {
  const s = xs.filter((x) => x !== null).sort((a, b) => a - b);
  if (!s.length) return null;
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const PARTS = ["likes", "comments", "shares", "saves"];

const pieces = parse(fs.readFileSync(args[0], "utf8")).map((r, i) => {
  for (const k of ["title", "platform", "format"]) if (!r[k]) throw new Error(`Row ${i + 2}: "${k}" is empty`);
  const views = num(r.views);
  const have = PARTS.map((k) => num(r[k]));
  const known = PARTS.filter((_, j) => have[j] !== null).join("+");
  const rate = views && known ? have.reduce((a, b) => a + (b ?? 0), 0) / views : null;
  return { ...r, views, clicks: num(r.clicks), rate, known };
});

const show = (v) => (v === null ? "no data" : String(v));
const pct = (v) => (v === null ? "no data" : `${(v * 100).toFixed(1)}%`);
const cell = (s) => String(s).replace(/\|/g, "\\|");
let md = `# Results\n\nSource: ${args[0].split("/").pop()}. Pieces compare only with the same platform and format.\n`;
const groups = Map.groupBy(pieces, (p) => `${p.platform} · ${p.format}`);
for (const [name, g] of [...groups].sort()) {
  const mv = median(g.map((p) => p.views)), mr = median(g.map((p) => p.rate));
  md += `\n## ${name} (${g.length})\n\n`;
  if (g.length < 3) md += "Fewer than 3 pieces: signals only, change nothing yet.\n\n";
  if (new Set(g.map((p) => p.known).filter(Boolean)).size > 1) md += "Rows report different interaction columns: compare rates with care.\n\n";
  md += `Median views: ${show(mv)}. Median interaction rate: ${pct(mr)}.\n\n| Piece | Tag | Views | × median | Interaction | Clicks |\n| --- | --- | --- | --- | --- | --- |\n`;
  for (const p of [...g].sort((a, b) => (b.views ?? -1) - (a.views ?? -1)))
    md += `| ${cell(p.title)} | ${cell(p.tag || "")} | ${show(p.views)} | ${p.views !== null && mv ? (p.views / mv).toFixed(1) : "–"} | ${pct(p.rate)} | ${show(p.clicks)} |\n`;
}
if (out) {
  // Keep the takeaways written under the last run.
  const old = fs.existsSync(out) ? fs.readFileSync(out, "utf8") : "";
  const i = old.indexOf("\n## Takeaways");
  fs.writeFileSync(out, md + (i >= 0 ? old.slice(i) : ""));
}
console.log(md);
