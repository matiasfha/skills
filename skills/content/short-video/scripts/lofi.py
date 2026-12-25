#!/usr/bin/env python3
"""Lo-fi background bed: the same recipe every time, so it can become your series' sound.

Usage: python3 lofi.py <out.wav> <seconds> [--seed N] [--variant 0..3]
The variant picks one of four chord loops in the same key and tempo, so episodes vary a little but stay recognisable.
Everything is synthesised here (no samples), so there is no licence and nothing for Content ID to match.
"""
import argparse, subprocess, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt

SR = 44100
BPM = 78
BEAT = 60 / BPM
BAR = 4 * BEAT
SWING = 0.58  # share of the beat the first 8th takes

# Four 4-bar loops in C major / A minor, voiced as 9ths and 13ths (MIDI notes, root first).
LOOPS = [
    [[50, 57, 60, 64, 65], [43, 53, 57, 59, 64], [48, 55, 59, 62, 64], [45, 55, 59, 60, 64]],  # Dm9 G13 Cmaj9 Am9
    [[53, 57, 60, 64, 67], [52, 55, 59, 62, 66], [50, 57, 60, 64, 65], [48, 55, 59, 62, 64]],  # Fmaj9 Em9 Dm9 Cmaj9
    [[45, 55, 59, 60, 64], [50, 57, 60, 64, 65], [43, 53, 57, 59, 64], [48, 55, 59, 62, 64]],  # Am9 Dm9 G13 Cmaj9
    [[53, 57, 60, 64, 67], [43, 53, 57, 59, 64], [52, 55, 59, 62, 67], [45, 55, 59, 60, 64]],  # Fmaj9 G13 Em7 Am9
]

hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def lp(x, f, o=2): return sosfilt(butter(o, f, "low", fs=SR, output="sos"), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, "high", fs=SR, output="sos"), x)
def bp(x, lo, hi): return sosfilt(butter(2, [lo, hi], "band", fs=SR, output="sos"), x)

def add(buf, x, at):
    i = int(at * SR)
    if i >= len(buf): return
    n = min(len(x), len(buf) - i)
    buf[i:i + n] += x[:n]

def ep_note(m, dur, vel, rng):
    """Electric-piano-ish tone: 2-op FM with a decaying index, slight detune and slow tremolo."""
    t = np.arange(int((dur + 1.2) * SR)) / SR
    f = hz(m) * (1 + rng.normal(0, 0.0015))
    idx = 1.6 * np.exp(-t * 3.5) + 0.25
    x = np.sin(2 * np.pi * f * t + idx * np.sin(2 * np.pi * f * t))
    x += 0.25 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 6)
    env = np.minimum(1, t / 0.008) * np.exp(-t * 1.1)
    rel = np.clip((dur + 1.2 - t) / 1.2, 0, 1)
    trem = 1 - 0.12 * (0.5 + 0.5 * np.sin(2 * np.pi * 4.2 * t))
    return vel * x * env * rel * trem

def kick(vel):
    t = np.arange(int(0.45 * SR)) / SR
    f = 45 + 75 * np.exp(-t * 28)
    return vel * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)

def snare(vel, rng):
    t = np.arange(int(0.3 * SR)) / SR
    body = np.sin(2 * np.pi * 185 * t) * np.exp(-t * 30)
    noise = bp(rng.normal(0, 1, len(t)), 900, 5000) * np.exp(-t * 18)
    return vel * lp(0.5 * body + 0.6 * noise, 4500)

def hat(vel, rng):
    t = np.arange(int(0.08 * SR)) / SR
    return vel * hp(rng.normal(0, 1, len(t)), 7000) * np.exp(-t * 60)

def render(seconds, seed, variant):
    rng = np.random.default_rng(seed)
    loop = LOOPS[variant % len(LOOPS)]
    n = int(seconds * SR)
    keys, bass, drums = np.zeros(n), np.zeros(n), np.zeros(n)
    bars = int(np.ceil(seconds / BAR))
    for b in range(bars):
        t0 = b * BAR
        ch = loop[b % 4]
        # Keys: strummed chord on beat 1, a softer re-hit on the "and" of 3.
        for j, m in enumerate(ch[1:]):
            add(keys, ep_note(m, BAR * 0.6, 0.16 * rng.uniform(0.85, 1.0), rng), t0 + j * 0.018 + rng.uniform(0, 0.01))
        for j, m in enumerate(ch[2:]):
            add(keys, ep_note(m, BEAT * 1.2, 0.09, rng), t0 + 2 * BEAT + SWING * BEAT + j * 0.015)
        # Bass: root, round and low, with a pickup on beat 4.
        t = np.arange(int(BAR * SR)) / SR
        f = hz(ch[0] - 12)
        bx = np.sin(2 * np.pi * f * t) * np.minimum(1, t / 0.02) * np.exp(-t * 0.6)
        add(bass, 0.32 * bx[: int(3 * BEAT * SR)] * np.minimum(1, (3 * BEAT - t[: int(3 * BEAT * SR)]) / 0.05), t0)
        add(bass, 0.22 * np.sin(2 * np.pi * f * 1.5 * t[: int(BEAT * SR)]) * np.exp(-t[: int(BEAT * SR)] * 2), t0 + 3 * BEAT)
        # Drums: drop in after 2 bars, out in the last bar.
        if 2 <= b < bars - 1:
            add(drums, kick(0.55), t0)
            add(drums, kick(0.35), t0 + 2 * BEAT + SWING * BEAT)
            add(drums, snare(0.28, rng), t0 + BEAT)
            add(drums, snare(0.28, rng), t0 + 3 * BEAT)
            for q in range(4):
                add(drums, hat(0.07, rng), t0 + q * BEAT)
                add(drums, hat(0.045, rng), t0 + q * BEAT + SWING * BEAT)
    # Tape wobble on the keys: a slow, tiny time warp.
    tt = np.arange(n) / SR
    warp = tt + 0.0018 * np.sin(2 * np.pi * 0.35 * tt) + 0.0006 * np.sin(2 * np.pi * 5.5 * tt)
    keys = np.interp(warp * SR, np.arange(n), keys)
    mix = lp(keys, 3200) + lp(bass, 400) + lp(drums, 6000)
    # Vinyl: soft hiss plus sparse crackle.
    hiss = lp(hp(rng.normal(0, 0.004, n), 1500), 6000)
    crackle = np.zeros(n)
    for i in rng.integers(0, n, int(seconds * 6)):
        crackle[i] = rng.choice([-1, 1]) * rng.uniform(0.02, 0.08)
    mix += hiss + lp(crackle, 5000)
    mix = np.tanh(mix * 1.3) / 1.3  # gentle saturation
    fade = np.minimum(1, np.minimum(tt / 1.5, (seconds - tt) / 2.0))
    mix *= np.clip(fade, 0, 1)
    return np.stack([mix, np.roll(mix, int(0.012 * SR)) * 0.95 + mix * 0.05], 1)  # a touch of width

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("out"); ap.add_argument("seconds", type=float)
    ap.add_argument("--seed", type=int, default=1); ap.add_argument("--variant", type=int, default=0)
    a = ap.parse_args()
    raw = a.out + ".raw.wav"
    sf.write(raw, render(a.seconds, a.seed, a.variant), SR)
    # Bed level: -20 LUFS on its own; the video mix sets the final level under the voice.
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-af", "loudnorm=I=-20:TP=-2:LRA=11", "-ar", str(SR), a.out], check=True)
    print(f"{a.out}: {a.seconds:.1f} s · {BPM} BPM · loop {a.variant} · seed {a.seed}")
