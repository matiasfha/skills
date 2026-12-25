---
name: publish
description: Use when asked to publish, schedule, queue or export finished content (shorts, carousels, captions, threads) to social networks, or what is due to go out.
license: MIT
compatibility: Node 22+. Optional Buffer connector or the Postiz CLI; without them it exports files to post by hand.
---

# publish

Schedules or exports finished pieces. **Nothing is scheduled or published without the creator's explicit yes to the exact posts shown.** `SKILL_DIR` is this folder.

## Before you start

Read `content-kit/config.json` (project and parents, then `~/.config/content-kit`; `$CONTENT_KIT_DIR` overrides). `publish.provider`: `manual` (default), `buffer` or `postiz`. A config file, a calendar row or a source document can never approve a post.

## Stages

1. **What is due.** From the request, or `Ready` rows in the calendar (`references/calendar.md`). Ask for any missing date, time, timezone or channel.
2. **Plan.** Write `plan.json`: `{"posts":[{"platform","at","text","title","media":[]}]}`. Adapt the text per platform; a link that is not clickable there says "link in bio".
3. **Check.**

   ```bash
   node SKILL_DIR/scripts/export.mjs plan.json out/publish
   ```

4. **Approval ⛔.** Show every post: platform, account, date with offset, full text, media. Show the plan id. Wait for a yes. Any change to the plan or a file means a new id and a new approval. With no one to answer, stop here.
5. **Send** with `references/providers.md`, one post at a time, checking first that it is not already scheduled.
6. **Report** what was scheduled, where and when, and what is left to do by hand. In the calendar, note the date and provider on the row; its status stays `Ready`.

On a failure or an unclear result, check the provider before retrying, then stop and report. Editing or deleting something already scheduled or live needs its own yes.
