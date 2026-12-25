# article

Blog posts and technical articles from an idea, notes, a URL, a file, Notion or Obsidian, in your voice.

## How it works

1. Reads and summarizes the source.
2. Proposes the angle and outline. **You approve.**
3. Checks facts against primary sources and drafts in Markdown.
4. Runs a separate review pass: accuracy, code, focus, voice, originality, honesty.
5. Delivers the draft and what is still missing. **You approve.** Optional social thread. It does not publish.

## Use it

Run `setup-content-kit` once, then ask:

- "Write an article about idempotency keys from my notes"
- "Turn this URL into a post with my take"
- "Review this draft, do not rewrite it"

## Configuration

In `content-kit/config.json`:

```json
"article": { "path": "articles", "frontmatter": ["title", "description", "date", "tags"], "words": 1200, "thread": true }
```

Your voice comes from `rules.md` and `samples/`. Optional content calendar: [details](references/calendar.md). Idea sources: [details](references/sources.md).

## Status

New. Not yet tested in a full run with an agent.
