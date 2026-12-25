# slides.json

`{ "slides": [ ... ] }`, 6–10 slides: cover, the reader's problem, 3–6 ideas, one "save this" list, one CTA.

| `type` | fields |
| --- | --- |
| `cover` | `title`, `accent` (second tone), `text` |
| `text` | `title`, `text` |
| `list` | `title`, `items[]` (≤ 5) |
| `code` | `title`, `lines[]` (≤ 9 lines of ≤ 42 characters), `text` |
| `cta` | `title`, `text`, `button` |

One idea per slide, each understandable alone. Cover title of 3–7 words. Brand comes from the content kit; `brand` in the file overrides colors. For a custom font, add it to `brand.fontFiles`, otherwise a system font is used unless it is installed.
