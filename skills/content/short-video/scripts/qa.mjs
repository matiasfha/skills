#!/usr/bin/env node
// qa.mjs — checks a rendered short before it goes out.
// Usage: node qa.mjs <video.mp4> [--max 60] [--freeze 1.2]
// Exit 0 = pass (warnings allowed), 1 = at least one FAIL.
import { execFileSync, spawnSync } from "node:child_process";

const file = process.argv[2];
const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? parseFloat(process.argv[i + 1]) : d;
};
if (!file) {
  console.error("Usage: node qa.mjs <video.mp4>");
  process.exit(1);
}
const MAX = arg("--max", 60);
const FREEZE = arg("--freeze", 1.2);
const results = [];
const add = (level, name, msg) => results.push({ level, name, msg });

// 1. Format
const probe = JSON.parse(
  execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", file], { encoding: "utf8" }),
);
const v = probe.streams.find((s) => s.codec_type === "video");
const a = probe.streams.find((s) => s.codec_type === "audio");
const duration = parseFloat(probe.format.duration);
const [fn, fd] = v.r_frame_rate.split("/").map(Number);
const fps = fn / fd;
v.width === 1080 && v.height === 1920
  ? add("PASS", "size", "1080×1920")
  : add("FAIL", "size", `${v.width}×${v.height}, expected 1080×1920`);
Math.abs(fps - 30) < 0.5 ? add("PASS", "fps", `${fps.toFixed(2)}`) : add("WARN", "fps", `${fps.toFixed(2)} (expected 30)`);
a ? add("PASS", "audio", `${a.codec_name} ${a.sample_rate} Hz`) : add("FAIL", "audio", "no audio track");
duration <= MAX
  ? add(duration < 15 ? "WARN" : "PASS", "duration", `${duration.toFixed(1)} s${duration < 15 ? " (very short)" : ""}`)
  : add("FAIL", "duration", `${duration.toFixed(1)} s > ${MAX} s`);

// 2. Frozen stretches (nothing moves for more than FREEZE s)
const fz = spawnSync(
  "ffmpeg",
  ["-hide_banner", "-i", file, "-vf", `scale=270:480,freezedetect=n=-60dB:d=${FREEZE}`, "-map", "0:v", "-f", "null", "-"],
  { encoding: "utf8" },
).stderr;
const starts = [...fz.matchAll(/freeze_start: ([\d.]+)/g)].map((m) => +m[1]);
const durs = [...fz.matchAll(/freeze_duration: ([\d.]+)/g)].map((m) => +m[1]);
if (!starts.length) add("PASS", "motion", `no still stretch over ${FREEZE} s`);
else
  starts.forEach((s, i) =>
    add("FAIL", "motion", `still from ${s.toFixed(2)} s for ${(durs[i] ?? duration - s).toFixed(2)} s — add motion or cut`),
  );

// 3. Loudness (target −14 LUFS integrated, true peak ≤ −1 dBTP)
if (a) {
  const lo = spawnSync("ffmpeg", ["-hide_banner", "-i", file, "-map", "0:a", "-af", "ebur128=peak=true", "-f", "null", "-"], {
    encoding: "utf8",
  }).stderr;
  const I = parseFloat((lo.match(/I:\s+(-?[\d.]+) LUFS/g) || []).pop()?.match(/-?[\d.]+/)[0]);
  const TP = parseFloat((lo.match(/Peak:\s+(-?[\d.]+) dBFS/g) || []).pop()?.match(/-?[\d.]+/)[0]);
  Math.abs(I + 14) <= 1.5 ? add("PASS", "loudness", `${I} LUFS`) : add("WARN", "loudness", `${I} LUFS (target −14 ±1.5)`);
  if (!Number.isNaN(TP)) TP <= -1 ? add("PASS", "true peak", `${TP} dBTP`) : add("WARN", "true peak", `${TP} dBTP (> −1)`);
}

// 4. Frame 0 is the thumbnail: not black, not empty
const yavg = spawnSync(
  "ffmpeg",
  ["-hide_banner", "-i", file, "-vf", "select=eq(n\\,0),signalstats,metadata=print:key=lavfi.signalstats.YAVG", "-frames:v", "1", "-f", "null", "-"],
  { encoding: "utf8" },
).stderr;
const y0 = parseFloat(yavg.match(/YAVG=([\d.]+)/)?.[1]);
const ydiff = spawnSync(
  "ffmpeg",
  ["-hide_banner", "-i", file, "-vf", "select=eq(n\\,0),signalstats,metadata=print:key=lavfi.signalstats.YMAX", "-frames:v", "1", "-f", "null", "-"],
  { encoding: "utf8" },
).stderr;
const ymax = parseFloat(ydiff.match(/YMAX=([\d.]+)/)?.[1]);
ymax > 120 ? add("PASS", "frame 0", `has bright content (YAVG ${y0}, YMAX ${ymax})`) : add("FAIL", "frame 0", `looks empty (YMAX ${ymax}): the hook must be on screen at 0 s`);

// Report
const icon = { PASS: "✅", WARN: "⚠️ ", FAIL: "❌" };
for (const r of results) console.log(`${icon[r.level]} ${r.name.padEnd(10)} ${r.msg}`);
const fails = results.filter((r) => r.level === "FAIL").length;
console.log(fails ? `\n${fails} FAIL — fix before publishing.` : "\nQA passed.");
process.exit(fails ? 1 : 0);
