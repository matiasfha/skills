# carousel

Branded Instagram or LinkedIn carousels (1080×1350) from an article, note, URL or idea, with the caption.

1. Reads the source and proposes the text of each slide. **You approve.**
2. Renders JPGs with your brand from `content-kit/` and fails if a slide overflows.
3. Runs a review pass and delivers slides and caption. It does not publish.

Ask: "Make a carousel from this article".

**Needs:** Node 22+ and `npm i playwright && npx playwright install chromium`.

**Status:** the renderer is tested with the example slides. Not yet tested in a full run with an agent.
