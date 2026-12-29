#!/usr/bin/env python3
"""clone_qwen.py — narration in your cloned voice with Qwen3-TTS (Apache-2.0, local, free).

Called by voice.mjs in `clone` mode (default engine); can also run alone:
  python3 clone_qwen.py --ref voice-ref.wav --jobs jobs.json --out-dir assets/vo

The reference needs its exact transcript next to it (voice-ref.txt) or in --ref-text.
jobs.json: [{"id": "s1", "text": "…"}, …]  → writes <out-dir>/<id>.wav
Each sentence is generated as its own take, so long scenes do not lose their ending.

Setup once (Python 3.10–3.12):
  python3 -m venv ~/.venvs/qwen-tts && ~/.venvs/qwen-tts/bin/pip install qwen-tts soundfile
  export QWEN_PYTHON=~/.venvs/qwen-tts/bin/python
"""
import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
import time


# Languages Qwen3-TTS speaks; use the chatterbox engine for others.
LANGUAGES = {"zh": "Chinese", "en": "English", "ja": "Japanese", "ko": "Korean", "de": "German",
             "fr": "French", "ru": "Russian", "pt": "Portuguese", "es": "Spanish", "it": "Italian"}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ref", required=True, help="10–30 s of clean speech, ending on a pause")
    ap.add_argument("--ref-text", help="transcript file (default: same name as --ref, .txt)")
    ap.add_argument("--jobs", required=True)
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--model", default="Qwen/Qwen3-TTS-12Hz-0.6B-Base")
    ap.add_argument("--device", default="auto")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--lang", default="en", help="two-letter code: " + ", ".join(LANGUAGES))
    a = ap.parse_args()

    language = LANGUAGES.get(a.lang.split("-")[0].lower())
    if not language:
        print(f'Qwen3-TTS does not speak "{a.lang}": set voice.engine to "chatterbox".', file=sys.stderr)
        return 2
    txt = a.ref_text or os.path.splitext(a.ref)[0] + ".txt"
    if not os.path.exists(txt):
        print(f"missing transcript of the reference: {txt}", file=sys.stderr)
        return 2
    ref_text = open(txt, encoding="utf-8").read().strip()
    try:
        import numpy as np
        import soundfile as sf
        import torch
        from qwen_tts import Qwen3TTSModel
    except ImportError as e:
        print(f"qwen-tts not installed in {sys.executable}: {e}\n"
              "Run: pip install qwen-tts soundfile (see the header of this file)", file=sys.stderr)
        return 2

    jobs = json.load(open(a.jobs, encoding="utf-8"))
    os.makedirs(a.out_dir, exist_ok=True)
    device = a.device if a.device != "auto" else ("cuda" if torch.cuda.is_available() else "cpu")
    with tempfile.TemporaryDirectory() as tmp:
        # trailing silence keeps the last words of the reference from leaking into the takes
        ref = os.path.join(tmp, "ref.wav")
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", a.ref, "-af", "apad=pad_dur=0.6",
                        "-ac", "1", "-ar", "24000", ref], check=True)
        t0 = time.time()
        model = Qwen3TTSModel.from_pretrained(a.model, device_map=device, dtype=torch.float32)
        prompt = model.create_voice_clone_prompt(ref_audio=ref, ref_text=ref_text, x_vector_only_mode=False)
        print(f"model ready on {device} in {time.time() - t0:.0f}s", file=sys.stderr)
        for j in jobs:
            torch.manual_seed(a.seed)
            t1 = time.time()
            parts, sr = [], 24000
            for sentence in re.split(r"(?<=[.!?…])\s+", j["text"].strip()):
                wavs, sr = model.generate_voice_clone(text=sentence, language=language, voice_clone_prompt=prompt)
                parts += [wavs[0], np.zeros(int(sr * 0.25), dtype=wavs[0].dtype)]
            wav = np.concatenate(parts[:-1])
            sf.write(os.path.join(a.out_dir, f"{j['id']}.wav"), wav, sr)
            print(f"{j['id']}: {len(wav) / sr:.1f}s audio in {time.time() - t1:.0f}s", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
