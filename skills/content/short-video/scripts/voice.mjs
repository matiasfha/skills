#!/usr/bin/env node
// voice.mjs — narration + timings for a project. Providers come from content-kit/config.json.
//
//   node voice.mjs <project> recorded <file>   your own recording: cleaned, transcribed, split into scenes
//   node voice.mjs <project> tts               local Kokoro TTS (through HyperFrames)
//   node voice.mjs <project> clone             your cloned voice, local: Qwen3-TTS or Chatterbox (voice.engine)
//   node voice.mjs <project> command           your own TTS program (voice.command: {in} text file, {out} wav)
//
// --allow-commands is required before any command from the config runs.
// Always writes assets/voice.wav (−14 LUFS, 48 kHz mono) and assets/timing.json:
//   { voiceDur, scenes: [{id, start, dur}], words: [{text, start, end}], align: "whisper" | "command" | "even" }
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { loadKit, kitFile } from "./kit.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));

const ALLOW = process.argv.includes("--allow-commands");
const [projArg, mode, file] = process.argv.slice(2).filter((a) => a !== "--allow-commands");
if (!projArg || !["tts", "clone", "recorded", "command"].includes(mode)) {
  console.error("Usage: node voice.mjs <project> recorded <file> | tts | clone | command [--allow-commands]");
  process.exit(1);
}
const proj = path.resolve(projArg);
const sb = JSON.parse(fs.readFileSync(path.join(proj, "storyboard.json"), "utf8"));
const assets = path.join(proj, "assets");
const kit = loadKit(proj, sb);
const V = kit.voice;
const voDir = path.join(assets, "vo");
fs.mkdirSync(voDir, { recursive: true });

// The project's pinned CLI, e.g. "npx --yes hyperframes@0.10.52".
const pkg = JSON.parse(fs.readFileSync(path.join(proj, "package.json"), "utf8"));
const hfCmd = (pkg.scripts?.check || "npx --yes hyperframes check").replace(/\s+check$/, "").split(/\s+/);
const hf = (args, opts = {}) => execFileSync(hfCmd[0], [...hfCmd.slice(1), ...args], { cwd: proj, encoding: "utf8", ...opts });
const ff = (args) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" });
const dur = (f) =>
  parseFloat(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { encoding: "utf8" }));
const wordsOf = (s) => String(s).split(/\s+/).filter(Boolean);
const run = (command, vars) => {
  if (!command?.length) throw new Error("This provider needs a \"command\" array in content-kit/config.json");
  const argv = command.map((a) => a.replace(/\{(in|out)\}/g, (_, k) => vars[k]));
  if (!ALLOW) {
    console.error(`The config wants to run: ${JSON.stringify(argv)}\nCheck it, then add --allow-commands.`);
    process.exit(1);
  }
  execFileSync(argv[0], argv.slice(1), { cwd: proj, stdio: "inherit" });
};
const LEAD = sb.voice?.lead ?? 0.15; // silence before the first word (frame 0 still shows the hook)
const GAP = sb.voice?.gap ?? 0.28; // breath between scenes

function loudnorm(src, dst) {
  // voice.wav is mono and the render plays it on both channels, which adds 3 LU: dual_mono measures it that way
  ff(["-i", src, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:dual_mono=true", "-ar", "48000", "-ac", "1", dst]);
}

function transcribe(audioFile) {
  const T = kit.transcription;
  if (T.provider === "even") return null;
  if (T.provider === "command") {
    const out = path.join(voDir, "_words.json");
    run(T.command, { in: audioFile, out });
    return JSON.parse(fs.readFileSync(out, "utf8")); // [{ text, start, end }]
  }
  try {
    const out = hf(["transcribe", audioFile, "--model", T.model, "--language", kit.language, "--json"], {
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 15 * 60 * 1000,
    });
    const res = JSON.parse(out.trim().split("\n").pop());
    if (res.ok === false) throw new Error(res.error?.message || "transcribe failed");
    const p = res.transcriptPath || res.path || path.join(assets, "transcript.json");
    const raw = JSON.parse(fs.readFileSync(path.resolve(proj, p), "utf8"));
    const arr = Array.isArray(raw) ? raw : raw.words || [];
    return arr.map((w) => ({ text: String(w.text ?? w.word).trim(), start: +w.start, end: +w.end })).filter((w) => w.text);
  } catch (e) {
    console.warn(`⚠ transcribe unavailable (${String(e.message).split("\n")[0]})`);
    return null;
  }
}

const timing = { scenes: [], words: [], align: "even" };

// What the voice says can differ from what the captions show: storyboard.pronounce maps
// written words to how the TTS should say them, e.g. { "deploy": "diplói", "prompt": "prómpt" }.
// Captions keep the written form.
const PRON = kit.pronounce;
const spoken = (text) =>
  Object.entries(PRON).reduce(
    (t, [w, say]) => t.replace(new RegExp(`(?<![\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "giu"), say),
    text,
  );

function synthClone(scenes) {
  const engine = V.engine;
  if (!["qwen", "chatterbox"].includes(engine)) {
    console.error(`Unknown voice.engine "${engine}" (qwen or chatterbox).`);
    process.exit(1);
  }
  const ref = kitFile(kit, V.ref);
  if (!ref) {
    console.error(`No reference audio "${V.ref}" in content-kit/. See references/providers.md, "Voice cloning".`);
    process.exit(1);
  }
  const jobs = path.join(voDir, "_jobs.json");
  fs.writeFileSync(jobs, JSON.stringify(scenes.map((s) => ({ id: s.id, text: spoken(s.say) }))));
  const common = ["--ref", ref, "--jobs", jobs, "--out-dir", voDir, "--lang", kit.language, "--seed", String(V.seed ?? 7)];
  let py, args;
  if (engine === "qwen") {
    const refText = kitFile(kit, V.ref.replace(/\.[^./\\]+$/, ".txt"));
    if (!refText) {
      console.error(`Qwen3-TTS needs the exact transcript of "${V.ref}" in a .txt file with the same name.`);
      process.exit(1);
    }
    py = process.env.QWEN_PYTHON || "python3";
    args = [path.join(HERE, "clone_qwen.py"), ...common, "--ref-text", refText, ...(V.model ? ["--model", V.model] : [])];
  } else {
    py = process.env.CHATTERBOX_PYTHON || "python3";
    args = [path.join(HERE, "clone_tts.py"), ...common, "--exaggeration", String(V.exaggeration ?? 0.5), "--cfg", String(V.cfg ?? 0.5)];
  }
  execFileSync(py, args, { stdio: "inherit" });
}

if (mode !== "recorded") {
  const voice = V.voice || (kit.language === "es" ? "ef_dora" : "af_heart");
  const speed = String(V.speed ?? 1.05);
  const parts = [];
  let t = LEAD;
  for (const s of sb.scenes) if (!s.say) throw new Error(`Scene ${s.id} has no "say" text`);
  // A scene listed in voice.keep reuses its existing wav (re-generate only the takes that sound wrong).
  const keep = new Set(V.keep || []);
  const todo = sb.scenes.filter((s) => !(keep.has(s.id) && fs.existsSync(path.join(voDir, `${s.id}.wav`))));
  if (mode === "clone" && todo.length) synthClone(todo);
  for (const s of sb.scenes) {
    const wav = path.join(voDir, `${s.id}.wav`);
    if (mode === "tts" && todo.includes(s))
      hf(["tts", "--text-file", writeTmp(s.id, spoken(s.say)), "--voice", voice, "--speed", speed, "-o", wav], { stdio: "inherit" });
    if (mode === "command" && todo.includes(s)) run(V.command, { in: writeTmp(s.id, spoken(s.say)), out: wav });
    // trim leading/trailing silence so scenes sit tight on the timeline
    const trimmed = path.join(voDir, `${s.id}.trim.wav`);
    ff(["-i", wav, "-af", "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse", trimmed]);
    const d = dur(trimmed);
    // Scene starts when the previous one ends; the first scene owns the lead-in.
    const start = timing.scenes.length ? t - GAP / 2 : 0;
    parts.push({ wav: trimmed, at: t, d });
    // even alignment: weight each word by its length + 2
    const ws = wordsOf(s.say);
    const weight = ws.reduce((a, w) => a + w.length + 2, 0);
    let wt = t;
    for (const w of ws) {
      const wd = (d * (w.length + 2)) / weight; // silence already trimmed
      timing.words.push({ text: w, start: +wt.toFixed(3), end: +(wt + wd).toFixed(3) });
      wt += wd;
    }
    t += d + GAP;
    timing.scenes.push({ id: s.id, start, dur: 0 });
  }
  const total = t - GAP + (V.hold ?? 1.4); // keep the CTA readable after the last word
  timing.scenes.forEach((s, i) => (s.dur = (timing.scenes[i + 1]?.start ?? total) - s.start));
  // mix parts at their offsets
  const inputs = parts.flatMap((p) => ["-i", p.wav]);
  const delays = parts.map((p, i) => `[${i}:a]adelay=${Math.round(p.at * 1000)}:all=1[a${i}]`).join(";");
  const mix = `${delays};${parts.map((_, i) => `[a${i}]`).join("")}amix=inputs=${parts.length}:normalize=0,apad=whole_dur=${total.toFixed(3)}`;
  const raw = path.join(voDir, "_mix.wav");
  ff([...inputs, "-filter_complex", mix, raw]);
  loudnorm(raw, path.join(assets, "voice.wav"));
  if (V.align !== "even") {
    const w = transcribe(path.join(assets, "voice.wav"));
    if (w && w.length >= timing.words.length * 0.8) {
      // keep the script's spelling, take whisper's times, matched by position
      timing.words = timing.words.map((sw, i) => (w[i] ? { text: sw.text, start: w[i].start, end: w[i].end } : sw));
      timing.align = kit.transcription.provider;
    }
  }
} else {
  if (!file) throw new Error("recorded mode needs a file");
  for (const s of sb.scenes) if (!s.say) throw new Error(`Scene ${s.id} has no "say" text`);
  let src = path.resolve(file);
  const C = kit.cleanup;
  if (C.provider === "command") {
    const out = path.join(voDir, "_clean.wav");
    run(C.command, { in: src, out });
    src = out;
  } else if (C.provider === "ffmpeg") {
    const out = path.join(voDir, "_clean.wav");
    ff(["-i", src, "-af", "highpass=f=80,afftdn=nf=-25", out]);
    src = out;
  } // "adobe": the agent cleans the file first (see SKILL.md); "none": use it as is
  if (V.cut !== false) {
    const out = path.join(voDir, "_cut.wav");
    execFileSync("python3", [path.join(HERE, "cut.py"), src, out], { stdio: "inherit" });
    src = out;
  }
  loudnorm(src, path.join(assets, "voice.wav"));
  const total = dur(path.join(assets, "voice.wav"));
  let w = transcribe(path.join(assets, "voice.wav"));
  timing.align = kit.transcription.provider;
  if (!w) {
    if (kit.transcription.provider !== "even") {
      console.error('Recorded mode needs word timings. Run `npx hyperframes transcribe` once to get the model, or set transcription.provider to "even".');
      process.exit(1);
    }
    const all = sb.scenes.flatMap((s) => wordsOf(s.say));
    const weight = all.reduce((a, x) => a + x.length + 2, 0);
    let t = 0;
    w = all.map((x) => {
      const start = t;
      t += (total * (x.length + 2)) / weight;
      return { text: x, start: +start.toFixed(3), end: +t.toFixed(3) };
    });
  }
  // Captions keep the script's spelling with the take's timing; scenes start where their first word is heard.
  const heard = path.join(voDir, "_heard.json");
  fs.writeFileSync(heard, JSON.stringify(w));
  const al = JSON.parse(
    execFileSync("python3", [path.join(HERE, "align.py"), path.join(proj, "storyboard.json"), heard], { encoding: "utf8" }),
  );
  console.log(`alignment: ${Math.round(al.matched * 100)}% of script words found in the take`);
  if (al.matched < 0.85) console.warn('⚠ The take drifts from the script: listen to it and fix the "say" lines.');
  timing.words = al.words;
  timing.scenes = al.scenes;
  timing.scenes.forEach((s, k) => (s.dur = (timing.scenes[k + 1]?.start ?? total) - s.start));
}

timing.voiceDur = dur(path.join(assets, "voice.wav"));
fs.writeFileSync(path.join(assets, "timing.json"), JSON.stringify(timing, null, 2));
console.log(
  `voice.wav ${timing.voiceDur.toFixed(2)} s · ${timing.scenes.length} scenes · ${timing.words.length} words · align=${timing.align}`,
);
for (const s of timing.scenes) if (s.dur > 6) console.warn(`⚠ ${s.id} lasts ${s.dur.toFixed(1)} s: split it (one beat every 2–4 s).`);

function writeTmp(id, text) {
  const p = path.join(voDir, `${id}.txt`);
  fs.writeFileSync(p, text);
  return p;
}
