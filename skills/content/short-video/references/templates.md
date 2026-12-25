# Scene templates

All are 1080×1920 and use the brand colors and fonts. `kicker` (optional) is a small factual line above the content.

| Template | For | props |
| --- | --- | --- |
| `title` | Huge two-tone title | `line1`, `line2` (accent), `pill`, `kicker`, `first` (visible from frame 0), `size1`, `size2` |
| `hook` | Scene 1 | `text`, `accent` (words), `kicker`, `size` |
| `cards` | 2–3 cards or a stack | `items[]`, `accent` (index), `layout` (`row`/`column`), `kicker`, `size` |
| `concept` | Define a term | `kicker`, `term`, `def`, `accent`, `size` |
| `chips` | Tokens or options with probabilities | `kicker`, `tokens[]`, `next` (label or `false`), `candidates[{t, p, win}]` |
| `flow` | 2–6 step process | `kicker`, `steps[]`, `loop`, `size` |
| `code` | Code that types itself | `filename`, `lines[]` (string or `{t, c}`, `c` = `cm`/`ok`/`bad`/`str`), `highlight[]`, `kicker`, `size` |
| `terminal` | Commands and output | `lines[]` (`{t, kind: "cmd"|"out"}`), `kicker`, `size` |
| `cta` | Closing | `series`, `text`, `accent`, `handle` |

Any scene also takes `props.stickers` (`[{ t, sub, side, y, accent, rot }]`) and `props.ghost` (giant outlined word; `""` removes it).

Text limits: hook ≤ 6 words; `title.line2` ≤ 3 short words; cards ≤ 3; `concept.term` ≤ 18 characters, `def` ≤ 12 words; chips ≤ 7; flow ≤ 6 steps of ≤ 22 characters; code ≤ 8 lines of ≤ 30 characters.

New scene type: copy a template to `templates/<name>.html` and add its function to `builders` in `scripts/build.mjs`. Follow the `/hyperframes` rules (`fromTo`, no `Math.random`, ids prefixed with `{{ID}}-`).
