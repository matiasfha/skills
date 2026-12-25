#!/usr/bin/env python3
"""clone_tts.py — narration in your cloned voice with Chatterbox Multilingual (MIT, local, free).

Called by voice.mjs in `clone` mode; can also run alone:
  python3 clone_tts.py --ref assets/voice-ref.wav --jobs jobs.json --out-dir assets/vo

jobs.json: [{"id": "s1", "text": "…"}, …]  → writes assets/vo/<id>.wav (24 kHz mono)

Setup once (Python 3.10–3.12 recommended):
  python3 -m venv ~/.venvs/chatterbox && ~/.venvs/chatterbox/bin/pip install chatterbox-tts
  export CHATTERBOX_PYTHON=~/.venvs/chatterbox/bin/python
First run downloads the model (~2 GB) from Hugging Face.
Optional: CHATTERBOX_CKPT=<dir> loads a local checkpoint instead (e.g. the Latin American Spanish finetune).
Every output carries Resemble's inaudible PerTh watermark.
"""
import argparse
import json
import os
import sys
import time


def pick_device(want: str) -> str:
    import torch

    if want != "auto":
        return want
    if torch.cuda.is_available():
        return "cuda"
    if getattr(torch.backends, "mps", None) and torch.backends.mps.is_available():
        return "mps"
    return "cpu"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ref", required=True, help="10–30 s of clean speech, same mic and tone as the videos")
    ap.add_argument("--jobs", required=True)
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--lang", default="es")
    ap.add_argument("--device", default="auto")
    ap.add_argument("--exaggeration", type=float, default=0.5, help="0.25–1.0; higher = more expressive")
    ap.add_argument("--cfg", type=float, default=0.5, help="lower (0.3) = slower, calmer pacing")
    ap.add_argument("--temperature", type=float, default=0.8)
    ap.add_argument("--seed", type=int, default=7, help="same seed + same text = same take")
    a = ap.parse_args()

    try:
        import torch
        import torchaudio as ta
        from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    except ImportError as e:
        print(f"chatterbox not installed in {sys.executable}: {e}\n"
              "Run: pip install chatterbox-tts (see the header of this file)", file=sys.stderr)
        return 2

    jobs = json.load(open(a.jobs, encoding="utf-8"))
    os.makedirs(a.out_dir, exist_ok=True)
    device = pick_device(a.device)
    t0 = time.time()
    ckpt = os.environ.get("CHATTERBOX_CKPT")
    model = (ChatterboxMultilingualTTS.from_local(ckpt, device) if ckpt
             else ChatterboxMultilingualTTS.from_pretrained(device=device))
    print(f"model ready on {device} in {time.time() - t0:.0f}s", file=sys.stderr)

    for j in jobs:
        torch.manual_seed(a.seed)
        t1 = time.time()
        wav = model.generate(
            j["text"],
            language_id=a.lang,
            audio_prompt_path=a.ref,
            exaggeration=a.exaggeration,
            cfg_weight=a.cfg,
            temperature=a.temperature,
        )
        out = os.path.join(a.out_dir, f"{j['id']}.wav")
        ta.save(out, wav.cpu(), model.sr)
        print(f"{j['id']}: {wav.shape[-1] / model.sr:.1f}s audio in {time.time() - t1:.0f}s", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
