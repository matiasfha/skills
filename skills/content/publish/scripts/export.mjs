#!/usr/bin/env node
// export.mjs — plan.json -> checked preview and a folder to post by hand. Node 22+, no dependencies.
//   node export.mjs <plan.json> [outDir]
// Publishes nothing. Exits 1 if any post has a problem. Prints a plan id that an approval refers to.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const [, , file, out = "out/publish"] = process.argv;
if (!file) {
  console.error("Usage: node export.mjs <plan.json> [outDir]");
  process.exit(1);
}
// Text limits as commonly documented; platforms change them.
const LIMITS = { instagram: 2200, tiktok: 2200, youtube: 5000, linkedin: 3000, x: 280, threads: 500 };
const NEEDS_MEDIA = ["instagram", "tiktok", "youtube"];
const base = path.dirname(path.resolve(file));
const raw = fs.readFileSync(file, "utf8");
const { posts } = JSON.parse(raw);
if (!Array.isArray(posts) || !posts.length) throw new Error("plan.json needs a non-empty posts array");

// Bracketed gaps the content skills leave for the creator, like [ARTICLE LINK] or [YOUR STORY: …].
const PLACEHOLDER = /\[[^\]]*\b(TODO|TBD|LINK|ENLACE|YOUR STORY|TU HISTORIA)\b[^\]]*\]|\bTBD\b/i;

const hash = crypto.createHash("sha256").update(raw);
const problems = [];
const items = posts.map((p, i) => {
  const at = `post ${i + 1} (${p.platform})`;
  if (!Object.hasOwn(LIMITS, p.platform)) problems.push(`${at}: unknown platform`);
  const text = p.text ?? "";
  const length = [...text].length;
  if (!text.trim()) problems.push(`${at}: empty text`);
  if (length > LIMITS[p.platform]) problems.push(`${at}: ${length} characters, limit ${LIMITS[p.platform]}`);
  if (PLACEHOLDER.test(text) || PLACEHOLDER.test(p.title ?? "")) problems.push(`${at}: unresolved placeholder`);
  if (p.platform === "youtube" && !(p.title?.trim() && [...p.title].length <= 100)) problems.push(`${at}: needs a title of up to 100 characters`);
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?(Z|[+-]\d\d:\d\d)$/.test(p.at ?? "") || Number.isNaN(Date.parse(p.at)))
    problems.push(`${at}: "at" must be ISO 8601 with an offset`);
  else if (Date.parse(p.at) < Date.now()) problems.push(`${at}: date is in the past`);
  const media = (p.media ?? []).map((m) => path.resolve(base, m));
  if (NEEDS_MEDIA.includes(p.platform) && !media.length) problems.push(`${at}: needs media`);
  for (const m of media) {
    if (!fs.existsSync(m)) problems.push(`${at}: missing file ${path.basename(m)}`);
    else hash.update(fs.readFileSync(m));
  }
  return { ...p, text, length, media };
});

const id = hash.digest("hex").slice(0, 8);
console.log(`Plan ${id}\n`);
for (const p of items)
  console.log(`— ${p.platform} · ${p.at} · ${p.length} chars · ${p.media.map((m) => path.basename(m)).join(", ") || "no media"}\n${p.title ? `${p.title}\n` : ""}${p.text}\n`);
if (problems.length) {
  console.error(problems.map((x) => `✗ ${x}`).join("\n"));
  process.exit(1);
}

const dir = path.join(out, id);
let list = `# Post by hand (plan ${id})\n\n`;
[...items].sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).forEach((p, i) => {
  const folder = `${String(i + 1).padStart(2, "0")}-${p.platform}`;
  fs.mkdirSync(path.join(dir, folder), { recursive: true });
  fs.writeFileSync(path.join(dir, folder, "text.txt"), (p.title ? `${p.title}\n\n` : "") + p.text + "\n");
  p.media.forEach((m, j) => fs.copyFileSync(m, path.join(dir, folder, `${String(j + 1).padStart(2, "0")}-${path.basename(m)}`)));
  list += `- [ ] ${p.at} · ${p.platform} · \`${folder}/\`\n`;
});
fs.writeFileSync(path.join(dir, "checklist.md"), list);
console.log(`Manual export → ${dir}`);
