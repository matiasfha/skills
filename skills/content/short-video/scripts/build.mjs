#!/usr/bin/env node
// build.mjs — turns storyboard.json + assets/timing.json into a HyperFrames project.
// Usage: node build.mjs <project-dir>
// Reads  <project>/storyboard.json and <project>/assets/timing.json (written by voice.mjs).
// Writes <project>/index.html and <project>/compositions/*.html (one file per scene + captions).
// Scenes are plain HTML afterwards: edit them by hand or in the HyperFrames desktop app.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadKit, kitFile } from "./kit.mjs";
import { buildAccents } from "./accents.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TPL = path.join(HERE, "..", "templates");
const proj = path.resolve(process.argv[2] || ".");
const sb = JSON.parse(fs.readFileSync(path.join(proj, "storyboard.json"), "utf8"));
const timingPath = path.join(proj, "assets", "timing.json");
if (!fs.existsSync(timingPath)) {
  console.error("Missing assets/timing.json — run voice.mjs first.");
  process.exit(1);
}
const timing = JSON.parse(fs.readFileSync(timingPath, "utf8"));

// ---------- brand ----------
const kit = loadKit(proj, sb);
const BRAND = kit.brand;
const LANG = kit.language;
const FOLLOW = { es: "Sígueme para más", pt: "Siga para mais" }[LANG] || "Follow for more";
const rgb = (hex) => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`Brand colors accent, sky and ground must be #rrggbb, got "${hex}"`);
  const n = parseInt(m[1], 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const light = rgb(BRAND.accent).map((c) => Math.round(c + (255 - c) * 0.6));
// Templates ship with placeholder glow colors; retint them with the user's palette.
const tint = (html) =>
  html
    .replaceAll("rgba(165,243,252,", `rgba(${light},`)
    .replaceAll("rgba(34,211,238,", `rgba(${rgb(BRAND.accent)},`)
    .replaceAll("rgba(56,189,248,", `rgba(${rgb(BRAND.sky)},`)
    .replaceAll("rgba(6, 182, 212,", `rgba(${rgb(BRAND.accent)},`);

// ---------- helpers ----------
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fill = (tpl, vars) => tpl.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
const words = (text, accent = []) =>
  String(text)
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      const bare = w.replace(/[.,:;!?¡¿"«»()]/g, "").toLowerCase();
      const hot = accent.map((a) => a.toLowerCase()).includes(bare);
      return `<span class="w${hot ? " accent" : ""}">${esc(w)}</span>`;
    })
    .join("");
// Letters animate one by one, but each word stays in a nowrap group so lines only break between words.
const chars = (text, cls = "ch") =>
  String(text)
    .split(/ +/)
    .map((w) => `<span style="white-space:nowrap;display:inline-block">${[...w].map((c) => `<span class="${cls}">${esc(c)}</span>`).join("")}</span>`)
    .join(" ");
const kicker = (k) => (k ? `<div class="kicker">${esc(k)}</div>` : "");
const autoSize = (text, { max = 120, min = 64, width = 740, charW = 0.66 } = {}) => { // Poppins is wider than Inter
  const n = String(text).length;
  let size = n <= 20 ? max : n <= 35 ? max * 0.84 : n <= 55 ? max * 0.72 : max * 0.6;
  const longest = Math.max(...String(text).split(/\s+/).map((w) => w.length));
  size = Math.min(size, width / (longest * charW));
  return Math.round(Math.max(min, size));
};
const baseCss = fs.readFileSync(path.join(TPL, "_base.css"), "utf8");
// Fira Code is not bundled with HyperFrames: ship the files with the project (SIL OFL).
const fontSrc = path.join(HERE, "..", "assets", "fonts");
fs.mkdirSync(path.join(proj, "assets", "fonts"), { recursive: true });
for (const f of fs.readdirSync(fontSrc)) fs.copyFileSync(path.join(fontSrc, f), path.join(proj, "assets", "fonts", f));
const userFaces = (BRAND.fontFiles || []).map(({ family, weight = 400, file }) => {
  const src = kitFile(kit, file);
  if (!src) throw new Error(`Font file not found in content-kit: ${file}`);
  fs.copyFileSync(src, path.join(proj, "assets", "fonts", path.basename(src)));
  return `@font-face { font-family: "${family}"; font-weight: ${weight}; src: url("assets/fonts/${path.basename(src)}"); }`;
});

// ---------- per-template variables ----------
const builders = {
  title(p, D, id) {
    return {
      LINE_A: words(p.line1 || "", []),
      LINE_B: words(p.line2 || "", []),
      SIZE_A: p.size1 || autoSize(p.line1 || "", { max: 104, width: 840 }),
      SIZE_B: p.size2 || autoSize(p.line2 || "", { max: 176, width: 840, charW: 0.7 }),
      PILL_HTML: p.pill ? `<div class="pill" id="${id}-pill">${esc(p.pill)}</div>` : "",
      KICKER_HTML: kicker(p.kicker),
      FIRST: p.first ? "true" : "false",
    };
  },
  cards(p) {
    const items = p.items || [];
    const row = p.layout ? p.layout === "row" : items.length <= 3 && items.every((t) => String(t).length <= 12);
    return {
      TILES_HTML: items.map((t, i) => `<div class="tile${i === p.accent ? " acc" : ""}">${esc(t)}</div>`).join(""),
      DIR: row ? "row" : "column",
      MINH: row ? 230 : 120,
      SIZE: p.size || (row ? 46 : 54),
      KICKER_HTML: kicker(p.kicker),
      ACCENT: BRAND.accent,
      LINE: BRAND.line,
    };
  },
  hook(p, D) {
    const n = String(p.text).split(/\s+/).length;
    return {
      WORDS: words(p.text, p.accent || []),
      KICKER_HTML: kicker(p.kicker),
      SIZE: p.size || autoSize(p.text, { max: 128 }),
      STAGGER: Math.min(0.14, Math.max(0.05, (D * 0.45) / n)).toFixed(3),
    };
  },
  concept(p, D) {
    const n = String(p.def || "").split(/\s+/).length || 1;
    return {
      KICKER: esc(p.kicker || ""),
      TERM_CHARS: chars(p.term),
      DEF_WORDS: words(p.def || "", p.accent || []),
      SIZE: p.size || autoSize(p.term, { max: 160, charW: 0.68 }),
      DEF_STAGGER: Math.min(0.12, Math.max(0.03, (D * 0.5) / n)).toFixed(3),
    };
  },
  code(p, D) {
    const lines = (p.lines || []).map((l) => (typeof l === "string" ? { t: l } : l));
    // fit the longest line in the 620 px window (34 px padding each side, mono ≈ 0.6 em per char)
    const longest = Math.max(1, ...lines.map((l) => [...l.t].length));
    const size = p.size || Math.max(24, Math.min(44, Math.floor(672 / (longest * 0.6))));
    const lineCls = (l) => l.c || (l.t.trim().startsWith("//") || l.t.trim().startsWith("#") ? "cm" : "");
    const codeHtml = lines.map((l) => `<span class="ln ${lineCls(l)}">${chars(l.t)}</span>`).join("");
    const hl = (p.highlight || [])
      .map((i) => `<span class="hl" style="top: calc(34px + ${i} * ${size}px * 1.55)"></span>`)
      .join("");
    return {
      FILENAME: esc(p.filename || "prompt.md"),
      CODE_HTML: codeHtml,
      HL_HTML: hl,
      KICKER_HTML: kicker(p.kicker),
      SIZE: size,
      TYPE_END: Math.min(D * 0.6, Math.max(0.8, lines.reduce((a, l) => a + l.t.length, 0) * 0.03)).toFixed(2),
    };
  },
  terminal(p, D, id) {
    const lines = (p.lines || []).map((l) => (typeof l === "string" ? { t: l, kind: "cmd" } : l));
    let at = 0.35;
    const steps = [];
    const html = lines
      .map((l, i) => {
        const sel = `#${id}-term .l${i} .ch`;
        if (l.kind === "out") {
          steps.push({ sel, kind: "show", at: +(at + 0.25).toFixed(2) });
          at += 0.35;
          const tone = /^\s*(✓|ok\b|pass)/i.test(l.t) || /\bpassed\b/.test(l.t) ? " pass" : /✗|error|fail|not a function/i.test(l.t) ? " fail" : "";
          return `<span class="ln out${tone} l${i}">${chars(l.t)}</span>`;
        }
        const dt = 0.035;
        steps.push({ sel, kind: "type", dt, at: +at.toFixed(2) });
        at += (l.t.length + 2) * dt + 0.2;
        return `<span class="ln l${i}"><span class="prompt">$ </span>${chars(l.t)}</span>`;
      })
      .join("");
    if (at > D) console.warn(`⚠ ${id}: terminal needs ${at.toFixed(1)}s but the scene lasts ${D.toFixed(1)}s`);
    const longest = Math.max(1, ...lines.map((l) => [...l.t].length + (l.kind === "out" ? 0 : 2)));
    const size = p.size || Math.max(24, Math.min(44, Math.floor(672 / (longest * 0.6))));
    return { TERM_HTML: html, STEPS: JSON.stringify(steps), KICKER_HTML: kicker(p.kicker), SIZE: size };
  },
  chips(p) {
    const chipsHtml =
      (p.tokens || []).map((t) => `<span class="chip">${esc(t)}</span>`).join("") +
      (p.next !== false
        ? `<span class="chip next"><span class="q">${esc(p.next || "?")}</span>${(p.candidates || []).find((c) => c.win) ? `<span class="ans">${esc(p.candidates.find((c) => c.win).t)}</span>` : ""}</span>`
        : "");
    const cands = (p.candidates || [])
      .map(
        (c) =>
          `<div class="cand${c.win ? " win" : ""}"><span>${esc(c.t)}</span><div class="track"><div class="fill" data-p="${c.p}"></div></div><span class="pct">${Math.round(c.p * 100)}%</span></div>`,
      )
      .join("");
    return { CHIPS_HTML: chipsHtml, CANDS_HTML: cands, KICKER_HTML: kicker(p.kicker) };
  },
  flow(p) {
    const st = p.steps || [];
    const html = st
      .map(
        (s, i) =>
          (i ? `<div class="link"></div>` : "") + `<div class="step"><span class="num">${String(i + 1).padStart(2, "0")}</span><span>${esc(s)}</span></div>`,
      )
      .join("");
    return {
      STEPS_HTML: html,
      LOOP_HTML: p.loop ? `<div class="loop" id="__ID__-loop">↻ ${esc(p.loop)}</div>` : "",
      KICKER_HTML: kicker(p.kicker),
      SIZE: p.size || (st.length > 4 ? 46 : 54),
      GAP: st.length > 4 ? 30 : 46,
      LINE: BRAND.line,
      ACCENT: BRAND.accent,
    };
  },
  cta(p) {
    return {
      SERIES: esc(p.series || ""),
      WORDS: words(p.text || FOLLOW, p.accent || []),
      HANDLE: esc(p.handle || BRAND.handle),
      SIZE: p.size || autoSize(p.text || "", { max: 104 }),
    };
  },
};

// ---------- scenes ----------
const compDir = path.join(proj, "compositions");
fs.mkdirSync(compDir, { recursive: true });
const tById = Object.fromEntries(timing.scenes.map((s) => [s.id, s]));
const hosts = [];
let total = 0;
for (const scene of sb.scenes) {
  const t = tById[scene.id];
  if (!t) throw new Error(`No timing for scene "${scene.id}" in assets/timing.json`);
  const D = +t.dur.toFixed(3);
  const tplFile = path.join(TPL, `${scene.template}.html`);
  if (!builders[scene.template] || !fs.existsSync(tplFile)) throw new Error(`Unknown template "${scene.template}"`);
  const vars = builders[scene.template](scene.props || {}, D, scene.id);
  let html = fill(fs.readFileSync(tplFile, "utf8"), {
    ...vars,
    BASE_CSS: [...userFaces, baseCss].join("\n"),
    ID: scene.id,
    DUR: D,
    ACCENT: BRAND.accent,
    LINE: BRAND.line,
    INK: BRAND.ink,
  });
  html = html.replaceAll("__ID__", scene.id);
  // Ghost word: one huge outlined word behind the scene, low in the frame, drifting slowly. It fills the lower third
  // (decorative only, so it may sit under platform UI) and gives every scene motion even while the voice holds.
  const P = scene.props || {};
  const ghostWord = P.ghost ?? (P.term || P.kicker || (P.filename ? P.filename.replace(/\.[a-z]+$/i, "") : "") || (scene.template === "terminal" ? "$_" : ""));
  // Stickers (v4): rotated square tiles on the frame edges that pop in and float. props.stickers = [{ t, sub, side, y, accent, rot }].
  // Right-hand ones stay above y 840 (TikTok's action rail starts there).
  const stickers = (P.stickers || []).map((st, i) => {
    const side = st.side || (i % 2 ? "right" : "left");
    const y = st.y ?? (side === "right" ? 430 : 760);
    const rot = st.rot ?? (side === "right" ? 8 : -8);
    const pos = side === "right" ? "right: 30px" : "left: 30px";
    return { html: `<div class="sticker${st.accent ? " acc" : ""}" id="${scene.id}-st${i}" data-layout-allow-overflow style="${pos}; top: ${y}px; transform: rotate(${rot}deg)">${esc(st.t)}${st.sub ? `<small>${esc(st.sub)}</small>` : ""}</div>`, rot, i };
  });
  if (stickers.length) {
    html = html.replace('<div class="safe"', `${stickers.map((x) => x.html).join("\n    ")}\n    <div class="safe"`);
    const anim = stickers
      .map(
        (x) =>
          `tl.fromTo("#${scene.id}-st${x.i}", { scale: 0, rotate: ${x.rot - 25} }, { scale: 1, rotate: ${x.rot}, duration: 0.45, ease: "back.out(2.6)" }, ${(0.25 + x.i * 0.3).toFixed(2)});\n      tl.fromTo("#${scene.id}-st${x.i}", { y: 0 }, { y: ${x.i % 2 ? 18 : -18}, duration: ${D}, ease: "sine.inOut" }, 0);`,
      )
      .join("\n      ");
    html = html.replace(`window.__timelines["${scene.id}"] = tl;`, `${anim}\n      window.__timelines["${scene.id}"] = tl;`);
  }
  if (ghostWord && !["cta", "hook", "title"].includes(scene.template)) {
    html = html.replace('<div class="bg"', `<div class="ghost" id="${scene.id}-ghost" data-layout-allow-overflow>${esc(ghostWord)}</div>\n    <div class="bg"`);
    html = html.replace(`window.__timelines["${scene.id}"] = tl;`, `tl.fromTo("#${scene.id}-ghost", { x: 40, opacity: 0 }, { x: -220, opacity: 1, duration: ${D}, ease: "none" }, 0);\n      window.__timelines["${scene.id}"] = tl;`);
  }
  fs.writeFileSync(path.join(compDir, `${scene.id}.html`), tint(html));
  hosts.push(
    `      <div id="${scene.id}" data-composition-id="${scene.id}" data-composition-src="compositions/${scene.id}.html" data-start="${t.start.toFixed(3)}" data-duration="${D}" data-track-index="1" data-track-kind="graphics" data-width="1080" data-height="1920"></div>`,
  );
  total = Math.max(total, t.start + D);
}

// ---------- captions ----------
// Groups of up to 4 words; break on punctuation or a pause ≥ 150 ms. One group visible at a time.
const W = (timing.words || []).filter((w) => w.text && /[\p{L}\p{N}]/u.test(w.text));
const groups = [];
let cur = [];
W.forEach((w, i) => {
  cur.push(w);
  const next = W[i + 1];
  const pause = next ? next.start - w.end : 1;
  if (cur.length >= (sb.captions?.maxWords || 4) || /[.,:;!?]$/.test(w.text) || pause >= 0.15 || !next) {
    groups.push(cur);
    cur = [];
  }
});
const capOn = sb.captions?.enabled !== false && groups.length > 0;
if (capOn) {
  const gHtml = groups
    .map(
      (g, gi) =>
        `<div class="cg" id="cap-g${gi}"><span class="pill">${g.map((w, wi) => `<span class="cw" id="cap-g${gi}-w${wi}">${esc(w.text)}</span>`).join(" ")}</span></div>`,
    )
    .join("\n      ");
  const tl = groups
    .map((g, gi) => {
      const start = Math.max(0.1, g[0].start - 0.05);
      const next = groups[gi + 1];
      const end = next ? Math.min(g.at(-1).end + 0.25, Math.max(0.1, next[0].start - 0.05)) : Math.min(g.at(-1).end + 0.4, total);
      const lines = [
        `tl.fromTo("#cap-g${gi}", { opacity: 0, y: 14, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.1, ease: "power2.out" }, ${start.toFixed(3)});`,
        ...g.map(
          (w, wi) =>
            `tl.set("#cap-g${gi}-w${wi}", { color: "${BRAND.accent}" }, ${w.start.toFixed(3)}); tl.set("#cap-g${gi}-w${wi}", { color: "${BRAND.ink}" }, ${Math.max(w.end, w.start + 0.08).toFixed(3)});`,
        ),
        `tl.to("#cap-g${gi}", { opacity: 0, duration: 0.08, ease: "power2.in" }, ${(end - 0.08).toFixed(3)});`,
        `tl.set("#cap-g${gi}", { opacity: 0, visibility: "hidden" }, ${end.toFixed(3)});`,
      ];
      return lines.join("\n        ");
    })
    .join("\n        ");
  fs.writeFileSync(
    path.join(compDir, "captions.html"),
    `<template>
  <style>
    #root { position: absolute; inset: 0; pointer-events: none; }
    /* Band y 1060–1220: above the bottom edge (y 1248) every 9:16 safe area allows. */
    #root .band { position: absolute; left: 0; right: 0; top: 1200px; height: 160px; }
    /* x 140–780: TikTok's action rail covers the right side below y 840 */
    #root .cg { position: absolute; left: 110px; right: 110px; bottom: 0; text-align: center; opacity: 0; overflow: visible;
      font-family: ${BRAND.fontDisplay}; font-weight: 800; font-size: 56px; line-height: 1.15; letter-spacing: -0.015em; word-spacing: 0.14em; color: ${BRAND.ink};
      text-shadow: none; }
    /* v4: captions sit in dark pills, centred, like the references */
    #root .cg .pill { display: inline; padding: 4px 22px; border-radius: 22px; background: rgba(${rgb(BRAND.ground)},0.92); box-decoration-break: clone; -webkit-box-decoration-break: clone; line-height: 1.42; }
  </style>
  <div id="root" data-composition-id="captions" data-width="1080" data-height="1920">
    <div class="band">
      ${gHtml}
    </div>
  </div>
  <script>
    (() => {
      const tl = gsap.timeline({ paused: true });
        ${tl}
      window.__timelines["captions"] = tl;
    })();
  </script>
</template>
`,
  );
  hosts.push(
    `      <div id="captions" data-composition-id="captions" data-composition-src="compositions/captions.html" data-start="0" data-duration="${total.toFixed(3)}" data-track-index="2" data-track-kind="captions" data-width="1080" data-height="1920"></div>`,
  );
}

// ---------- hand-drawn accents (optional) ----------
rgb(BRAND.accent); // the color goes into CSS: fail early if it is not #rrggbb
const accents = buildAccents({ sb, timing, proj, kit, color: BRAND.accent });
if (accents) hosts.push(accents(total));

// ---------- audio ----------
const audio = [
  `      <audio id="vo" src="assets/voice.wav" data-start="0" data-duration="${timing.voiceDur.toFixed(3)}" data-track-index="3"></audio>`,
];
if (sb.music?.file)
  audio.push(
    `      <audio id="music" src="${esc(sb.music.file)}" data-start="0" data-duration="${total.toFixed(3)}" data-volume="${sb.music.volume ?? 0.12}" data-fade-out="1.5" data-track-index="4"></audio>`,
  );

// ---------- brand badge ----------
// Persistent corner badge: round logo + name, just below the top UI band. It fades out when the CTA starts.
// Turn off with brand.badge = false. The logo comes from content-kit/.
const logo = kitFile(kit, BRAND.logo);
if (BRAND.badge !== false && logo) {
  const logoName = `logo${path.extname(logo)}`;
  fs.copyFileSync(logo, path.join(proj, "assets", logoName));
  const cta = sb.scenes.find((x) => x.template === "cta");
  const ctaStart = cta ? timing.scenes.find((t) => t.id === cta.id)?.start : null;
  const name = esc(BRAND.name);
  fs.writeFileSync(path.join(proj, "compositions", "badge.html"), `<template>
  <style>
    #root { position: absolute; inset: 0; pointer-events: none; }
    #root .badge { position: absolute; left: 120px; top: 250px; display: flex; align-items: center; gap: 18px; opacity: 0.88; }
    #root .badge img { width: 60px; height: 60px; border-radius: 50%; box-shadow: 0 0 0 2px ${BRAND.line}; }
    #root .badge span { font-family: var(--font-display); font-weight: 600; font-size: 30px; letter-spacing: -0.01em; color: var(--ink); }
  </style>
  <div id="root" data-composition-id="badge" data-width="1080" data-height="1920">
    <div class="badge" id="badge-box"><img src="assets/${logoName}" alt="" /><span>${name}</span></div>
  </div>
  <script>
    (() => {
      const tl = gsap.timeline({ paused: true });
      tl.fromTo("#badge-box", { opacity: 0.88 }, { opacity: 0.88, duration: 0.01 }, 0);
      ${ctaStart != null ? `tl.to("#badge-box", { opacity: 0, duration: 0.3, ease: "power2.in" }, ${Math.max(0, ctaStart - 0.3).toFixed(3)});` : ""}
      window.__timelines["badge"] = tl;
    })();
  </script>
</template>
`);
  hosts.push(`      <div id="badge" data-composition-id="badge" data-composition-src="compositions/badge.html" data-start="0" data-duration="${total.toFixed(3)}" data-track-index="5" data-track-kind="graphics" data-width="1080" data-height="1920"></div>`);
}

// ---------- root ----------
const index = `<!doctype html>
<html lang="${esc(LANG)}" data-resolution="portrait">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <title>${esc(sb.title || "video")}</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      :root {
        --ground: ${BRAND.ground}; --panel: ${BRAND.panel}; --line: ${BRAND.line}; --grid: ${BRAND.grid};
        --ink: ${BRAND.ink}; --ink-dim: ${BRAND.inkDim}; --accent: ${BRAND.accent}; --accent-soft: ${BRAND.accentSoft};
        --good: ${BRAND.good}; --bad: ${BRAND.bad}; --sky: ${BRAND.sky}; --wash: ${BRAND.wash};
        --code-bg: ${BRAND.codeBg}; --code-bar: ${BRAND.codeBar}; --code-ink: ${BRAND.codeInk}; --code-comment: ${BRAND.codeComment}; --code-string: ${BRAND.codeString};
        --font-display: "${BRAND.fontDisplay}", sans-serif; --font-body: "${BRAND.fontBody}", sans-serif; --font-mono: "${BRAND.fontMono}", monospace;
      }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1080px; height: 1920px; overflow: hidden; }
      #bgfill { position: absolute; inset: 0; background: var(--ground); }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${total.toFixed(3)}" data-width="1080" data-height="1920">
      <div id="bgfill"></div>
${hosts.join("\n")}
${audio.join("\n")}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`;
fs.writeFileSync(path.join(proj, "index.html"), index);
console.log(`Built ${sb.scenes.length} scenes, ${groups.length} caption groups, ${total.toFixed(2)} s → ${proj}`);
if (total > 60) console.warn("⚠ Over 60 s: Shorts allows up to 3 min but retention drops; aim for 30–55 s.");
