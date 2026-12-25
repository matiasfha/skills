---
name: results
description: Use when asked how published content performed, for metrics or analytics of shorts, carousels or articles, or what to repeat, stop or test next.
license: MIT
compatibility: Node 22+. A CSV export, or a connector with analytics (Buffer, Metricool, Postiz or similar).
---

# results

Turns the numbers of your published pieces into decisions for the next ones. It reads; it does not post, and it never estimates a missing number. `SKILL_DIR` is this folder.

## Before you start

Read `content-kit/config.json` and `rules.md` (project and parents, then `~/.config/content-kit`; `$CONTENT_KIT_DIR` overrides). `results.source`: `csv` (default), `buffer`, `postiz` or `connector`.

## Stages

1. **Collect.** `references/sources.md`. Note the source and date of every number. Compare pieces at a similar age. Ask once for everything missing.
2. **Compare.** Write `metrics.csv` (columns in the script header), then:

   ```bash
   node SKILL_DIR/scripts/results.mjs metrics.csv --out content-kit/results.md
   ```

3. **Read it.** 1–2 pieces pointing one way is a signal; 3 or more a hypothesis; only a repeat test that changed one variable makes a pattern. Say what else could explain it (topic, day, algorithm).
4. **Answer** in a few lines: **Repeat**, **Stop**, **Test** (one experiment, the variable and the metric that decides it). Add them under `## Takeaways` in `content-kit/results.md`, where `research` reads them.

Do not change `rules.md` or the calendar without the creator's OK. Running the script again rewrites the tables and keeps the `## Takeaways` section.
