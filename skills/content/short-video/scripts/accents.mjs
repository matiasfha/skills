// accents.mjs — your own handwriting and marker strokes, used as sparse accents on top of the scenes.
// Images live in content-kit/hand/: transparent PNGs named A.png … Z.png, 0.png … 9.png (and any other
// letter, such as Ñ.png), plus circle.png, line.png, arrow.png, scratch.png. Only their shape is used.
// storyboard scene: "accent": { "type": "circle"|"underline"|"strike"|"arrow"|"scratch"|"word",
//   "at": "send" (word in that scene's narration) | 1.2 (seconds from scene start),
//   "x","y" (top left) and "w","h" in px; for "word": "text", "x" = centre, "y" = top, "h" = letter height }
import fs from "node:fs";
import path from "node:path";
import { kitFile } from "./kit.mjs";

const STROKE = { circle: "circle", underline: "line", strike: "line", arrow: "arrow", scratch: "scratch" };
const TILDE = { "Á": "A", "É": "E", "Í": "I", "Ó": "O", "Ú": "U" };
const MAX = 4;
const HOLD = 0.8; // seconds an accent stays fully drawn before its scene ends

export function buildAccents({ sb, timing, proj, kit, color }) {
  const list = sb.scenes.filter((s) => s.accent || s.accents);
  if (!list.length) return null;
  const fail = (m) => { throw new Error(`accents: ${m}`); };
  if (list.some((s) => s.accents)) fail('use "accent" (one per scene), not "accents"');
  if (list.length > MAX) fail(`${list.length} accents; the limit is ${MAX} per video`);

  const dst = path.join(proj, "assets", "hand");
  fs.mkdirSync(dst, { recursive: true });
  const size = (name) => {
    const file = kitFile(kit, path.join("hand", `${name}.png`));
    if (!file) fail(`missing content-kit/hand/${name}.png`);
    fs.copyFileSync(file, path.join(dst, `${name}.png`));
    const b = fs.readFileSync(file);
    if (b.length < 24 || b.toString("latin1", 1, 4) !== "PNG") fail(`${name}.png is not a PNG`);
    return [b.readUInt32BE(16), b.readUInt32BE(20)];
  };
  const piece = (name, x, y, w, h, rot = 0) => {
    const u = `url('assets/hand/${encodeURIComponent(name)}.png')`;
    return `<i data-layout-allow-overflow style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;transform:rotate(${rot}deg);-webkit-mask-image:${u};mask-image:${u}"></i>`;
  };
  const inside = (id, x, y, w, h) => {
    if (x < 0 || y < 0 || x + w > 1080 || y + h > 1920) fail(`scene ${id}: accent falls outside the frame`);
  };

  const els = [], tl = [];
  list.forEach((scene, n) => {
    const a = scene.accent;
    // these values end up in the generated HTML, and storyboards can come from untrusted material
    for (const key of ["x", "y", "w", "h"])
      if (a[key] !== undefined && !Number.isFinite(a[key])) fail(`scene ${scene.id}: "${key}" must be a number`);
    if (a.type === "word" ? !/^[\p{L}\p{N} ]+$/u.test(a.text ?? "") : !Object.hasOwn(STROKE, a.type))
      fail(`scene ${scene.id}: unknown type, or "text" with other than letters, digits and spaces`);
    if (a.x === undefined || a.y === undefined) fail(`scene ${scene.id}: "x" and "y" are required`);
    if (typeof a.at !== "string" && a.at !== undefined && !Number.isFinite(a.at)) fail(`scene ${scene.id}: "at" must be a word or seconds`);
    const t = timing.scenes.find((s) => s.id === scene.id);
    let at;
    if (typeof a.at === "string") {
      const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
      const hit = (timing.words || []).find((w) => w.start >= t.start - 0.1 && w.start < t.start + t.dur && norm(w.text) === norm(a.at));
      if (!hit) fail(`scene ${scene.id}: word "${a.at}" is not in its narration`);
      at = hit.start;
    } else at = t.start + (a.at ?? 0.2);
    const end = t.start + t.dur - 0.16;
    const dur = a.type === "word" ? Math.min(0.12 * a.text.length, 0.8) : 0.5;
    if (at + dur + HOLD > end) at = Math.max(t.start, end - dur - HOLD); // a late word starts the accent earlier
    const id = `acc${n}`;

    if (a.type === "word") {
      const h = a.h ?? 120, gap = h * 0.12, parts = [];
      let x = 0;
      for (const ch of a.text.toUpperCase()) {
        if (ch === " ") { x += h * 0.45; continue; }
        // without a 0.png, the letter O stands in for zero
        const name = ch === "0" && !kitFile(kit, path.join("hand", "0.png")) ? "O" : TILDE[ch] || ch;
        const [iw, ih] = size(name);
        const w = Math.round((iw * h) / ih);
        parts.push({ name, x: Math.round(x), w, tilde: ch in TILDE });
        x += w + gap;
      }
      const width = Math.round(x - gap), left = Math.round(a.x - width / 2);
      inside(scene.id, left, a.y, width, h);
      if (parts.some((p) => p.tilde)) size("line");
      parts.forEach((p, i) => {
        const marks = piece(p.name, p.x, 0, p.w, h) + (p.tilde ? piece("line", p.x + Math.round(p.w * 0.3), -Math.round(h * 0.24), Math.round(h * 0.34), Math.round(h * 0.12), -35) : "");
        els.push(`<div class="a ${id}" id="${id}-${i}" style="left:${left}px;top:${a.y}px">${marks}</div>`);
        tl.push(`tl.set("#${id}-${i}", { opacity: 1 }, ${(at + (i * dur) / parts.length).toFixed(3)});`);
      });
    } else {
      const name = STROKE[a.type];
      const [iw, ih] = size(name);
      const w = a.w ?? 400, h = a.h ?? (a.type === "underline" || a.type === "strike" ? 32 : Math.round((ih * w) / iw));
      inside(scene.id, a.x, a.y, w, h);
      const circle = a.type === "circle";
      els.push(`<div class="a ${id}${circle ? " rad" : ""}" id="${id}-0" style="left:${a.x}px;top:${a.y}px;width:${w}px;height:${h}px">${piece(name, 0, 0, w, h)}</div>`);
      tl.push(circle
        ? `tl.fromTo("#${id}-0", { "--a": "0deg", opacity: 1 }, { "--a": "380deg", duration: ${dur}, ease: "none" }, ${at.toFixed(3)});`
        : `tl.fromTo("#${id}-0", { clipPath: "inset(-30% 100% -30% -5%)", opacity: 1 }, { clipPath: "inset(-30% -5% -30% -5%)", duration: ${dur}, ease: "none" }, ${at.toFixed(3)});`);
    }
    tl.push(`tl.set("#root .${id}", { opacity: 0 }, ${end.toFixed(3)});`);
  });

  return (total) => {
    fs.writeFileSync(path.join(proj, "compositions", "accents.html"), `<template>
  <style>
    #root { position: absolute; inset: 0; pointer-events: none; }
    #root .a { position: absolute; width: 1px; height: 1px; opacity: 0; }
    #root .a i { position: absolute; background: ${color}; -webkit-mask-size: 100% 100%; mask-size: 100% 100%; }
    #root .a.rad { -webkit-mask-image: conic-gradient(from -20deg, #000 var(--a), transparent 0); mask-image: conic-gradient(from -20deg, #000 var(--a), transparent 0); }
  </style>
  <div id="root" data-composition-id="accents" data-width="1080" data-height="1920">
    ${els.join("\n    ")}
  </div>
  <script>
    (() => {
      const tl = gsap.timeline({ paused: true });
      ${tl.join("\n      ")}
      window.__timelines["accents"] = tl;
    })();
  </script>
</template>
`);
    return `      <div id="accents" data-composition-id="accents" data-composition-src="compositions/accents.html" data-start="0" data-duration="${total.toFixed(3)}" data-track-index="6" data-track-kind="graphics" data-width="1080" data-height="1920"></div>`;
  };
}
