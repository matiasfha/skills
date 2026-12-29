#!/usr/bin/env python3
"""align.py <storyboard.json> <words.json> — script spelling with the take's timing.

Prints {words, scenes, matched}. Script and transcript are aligned character by
character, so words the transcriber got wrong do not shift the following scenes.
"""
import difflib
import json
import sys
import unicodedata

sb = json.load(open(sys.argv[1], encoding="utf-8"))
heard = [x for x in json.load(open(sys.argv[2], encoding="utf-8")) if x["text"]]


def norm(text):
    # drop accents, case and punctuation; keeps non-Latin letters
    return "".join(c for c in unicodedata.normalize("NFD", text.lower()) if c.isalnum())


script = [(t, i) for i, s in enumerate(sb["scenes"]) for t in s["say"].split()]


def chars(tokens):
    text, owner = "", []
    for k, token in enumerate(tokens):
        n = norm(token)
        text += n
        owner += [(k, j, len(n)) for j in range(len(n))]
    return text, owner


a, oa = chars([t for t, _ in script])
b, ob = chars([x["text"] for x in heard])
times = {}
for i, j, n in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
    for d in range(n):
        k = oa[i + d][0]
        q, c, length = ob[j + d]
        s, e = heard[q]["start"], heard[q]["end"]
        t0, t1 = s + (e - s) * c / length, s + (e - s) * (c + 1) / length
        v = times.get(k, (t0, t1))
        times[k] = (min(v[0], t0), max(v[1], t1))

words = []
for k, (t, _) in enumerate(script):
    if k in times:
        start, end = times[k]
    else:  # not found: share the gap up to the next matched word
        start = words[-1]["end"] if words else 0.15
        found = next((j for j in range(k + 1, len(script)) if j in times), None)
        nxt = times[found][0] if found is not None else start + 0.3
        missing = (found if found is not None else len(script)) - k
        end = start + max(0.08, (nxt - start) / missing)
    words.append({"text": t, "start": round(start, 3), "end": round(max(end, start + 0.08), 3)})

scenes = []
for i, s in enumerate(sb["scenes"]):
    first = next(words[k] for k, (_, j) in enumerate(script) if j == i)
    scenes.append({"id": s["id"], "start": 0 if i == 0 else round(max(0, first["start"] - 0.12), 3)})
matched = round(len(times) / max(1, len(script)), 3)
json.dump({"words": words, "scenes": scenes, "matched": matched}, sys.stdout)
