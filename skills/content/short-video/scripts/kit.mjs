// kit.mjs — loads the user's content-kit/ folder (brand, voice, providers).
// Lookup order: $CONTENT_KIT_DIR, then content-kit/ in the project or any parent, then ~/.config/content-kit.
// Precedence: built-in defaults < content-kit/config.json < storyboard.json (brand, voice, pronounce only).
// Commands and providers that run programs are read from the kit only, never from a storyboard.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const DEFAULTS = {
  language: "en",
  brand: {
    name: "", handle: "", logo: "logo.png", badge: true,
    ground: "#0b0d12", panel: "#171a21", line: "#2a2f3a", grid: "rgba(255,255,255,0.03)",
    ink: "#ffffff", inkDim: "#a3a9b8", accent: "#a3e635", accentSoft: "rgba(163,230,53,0.14)",
    wash: "rgba(163,230,53,0.07)", sky: "#5eead4", good: "#34d399", bad: "#f87171",
    codeBg: "#10131a", codeBar: "#1c212c", codeInk: "#d6deeb", codeComment: "#8a94a6", codeString: "#ecc48d",
    fontDisplay: "Inter", fontBody: "Inter", fontMono: "Fira Code", fontFiles: [],
  },
  voice: { provider: "recorded", ref: "voice-ref.wav", engine: "qwen", command: [] },
  cleanup: { provider: "ffmpeg", command: [] },
  transcription: { provider: "whisper", model: "small", command: [] },
  pronounce: {},
};

function findKit(from) {
  if (process.env.CONTENT_KIT_DIR) return path.resolve(process.env.CONTENT_KIT_DIR);
  for (let d = path.resolve(from); ; d = path.dirname(d)) {
    const c = path.join(d, "content-kit");
    if (fs.existsSync(path.join(c, "config.json"))) return c;
    if (path.dirname(d) === d) break;
  }
  const home = path.join(os.homedir(), ".config", "content-kit");
  return fs.existsSync(path.join(home, "config.json")) ? home : null;
}

export function loadKit(proj, sb = {}) {
  const dir = findKit(proj);
  const cfg = dir ? JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8")) : {};
  if (!dir) console.warn("⚠ No content-kit/config.json found: using the neutral defaults. Run the setup-content-kit skill.");
  const { provider: _p, command: _c, ref: _r, model: _m, ...sbVoice } = sb.voice || {};
  return {
    dir,
    language: cfg.language || DEFAULTS.language,
    brand: { ...DEFAULTS.brand, ...cfg.brand, ...sb.brand },
    voice: { ...DEFAULTS.voice, ...cfg.voice, ...sbVoice },
    cleanup: { ...DEFAULTS.cleanup, ...cfg.cleanup },
    transcription: { ...DEFAULTS.transcription, ...cfg.transcription },
    pronounce: { ...cfg.pronounce, ...sb.pronounce },
  };
}

// Resolve a file named in the kit. It must stay inside the kit folder.
export function kitFile(kit, name) {
  if (!kit.dir || !name) return null;
  const p = path.resolve(kit.dir, name);
  if (!p.startsWith(kit.dir + path.sep)) throw new Error(`${name} must be inside ${kit.dir}`);
  return fs.existsSync(p) ? p : null;
}
