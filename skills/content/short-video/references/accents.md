# Hand-drawn accents (optional)

Your own handwriting and marker strokes, drawn over the scenes to mark what the viewer should remember.

## Your files: `content-kit/hand/`

Transparent PNGs, one per glyph or stroke. Only the shape is used; the color is the brand `accent`.

- Letters and digits: `A.png` … `Z.png`, `Ñ.png`, `0.png` … `9.png`. Only the ones your words need.
- Strokes: `circle.png`, `line.png` (also underlines, strikes and accent marks), `arrow.png` (pointing right), `scratch.png`.

Draw with a dark marker on white paper, photograph it, and crop each shape onto a transparent background.

## In the storyboard: one `accent` per scene

```json
"accent": { "type": "circle", "at": "send", "x": 245, "y": 935, "w": 575, "h": 195 }
"accent": { "type": "word", "text": "WAIT", "at": 0.1, "x": 540, "y": 1095, "h": 120 }
```

- `type`: `circle`, `underline`, `strike`, `arrow`, `scratch` or `word`.
- `at`: a word of that scene's narration, or seconds from the start of the scene. If it falls near the end of the scene, the accent starts earlier so it stays visible.
- `x`, `y`, `w`, `h`: pixels on the 1080×1920 frame. For `word`, `x` is the centre, `y` the top and `h` the letter height.

## Rules

- 2 to 4 per video, never two at once. The build rejects more than 4.
- Only on the word or number to remember. `strike` only crosses out something the script says is false.
- `word` is for short words. Accented vowels (Á É Í Ó Ú) are built from the letter and `line.png`; there is no punctuation.
- Set the positions from the snapshots, rebuild and look again.
