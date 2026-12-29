#!/usr/bin/env python3
"""cut.py <in> <out.wav> — shorten the pauses in a recording.

Silences over 0.35 s (below -40 dB) are cut, keeping 0.12 s of air on each side,
0.15 s before the first word and 0.6 s at the end. Needs only ffmpeg.
"""
import re
import subprocess
import sys

src, dst = sys.argv[1:3]
log = subprocess.run(
    ["ffmpeg", "-hide_banner", "-i", src, "-af", "silencedetect=noise=-40dB:d=0.35", "-f", "null", "-"],
    capture_output=True, text=True, check=True,
).stderr
total = float(subprocess.check_output(
    ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src]))
starts = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", log)]
ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
ends += [total] * (len(starts) - len(ends))

keep, pos = [], 0.0
for a, b in zip(starts, ends):
    if a > 0.2 and a + 0.12 > pos:
        keep.append((pos, a + 0.12))
    pos = max(pos, b - 0.12 if b < total - 0.2 else total)
if pos < total:
    keep.append((pos, total))
if not keep:
    sys.exit("cut.py: the recording is silent")

parts = ";".join(
    f"[0:a]atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.01,"
    f"afade=t=out:st={max(0, b - a - 0.01):.3f}:d=0.01[a{i}]"
    for i, (a, b) in enumerate(keep))
graph = parts + ";" + "".join(f"[a{i}]" for i in range(len(keep))) + \
    f"concat=n={len(keep)}:v=0:a=1,adelay=150:all=1,apad=pad_dur=0.6[o]"
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", src,
                "-filter_complex", graph, "-map", "[o]", dst], check=True)
print(f"{total:.2f}s, {len(starts)} silences, {len(keep)} segments kept")
