---
name: setup-content-kit
description: Use when setting up or changing the brand, logo, colors, fonts, writing rules, language or voice providers used by the content skills, or when no content-kit folder exists yet.
license: MIT
---

# setup-content-kit

Creates the `content-kit/` folder that the content skills read. Run once per creator or project, and again to change something.

1. Ask where it lives: this project (`./content-kit`) or for all projects (`~/.config/content-kit`). If it exists, edit it and keep what the person did not ask to change.
2. Copy the files in `template/` there, without overwriting. Rename `gitignore` to `.gitignore` so voice samples stay out of git.
3. Ask, a few questions at a time, accepting "skip" (defaults stay):
   - Language of the videos.
   - Where ideas usually come from: chat, a folder, an Obsidian vault or a Notion database or page. Each request can override it.
   - Optional content calendar: none, a Markdown file or a Notion database.
   - For articles: output folder, frontmatter fields, length, and whether to write a thread.
   - For research: topics, audience and pages to watch.
   - Two or three texts that sound like them, saved in `content-kit/samples/`.
   - Name and handle shown on screen.
   - Logo file (square PNG), accent color, background color, fonts.
   - Tone, audience, calls to action, words to avoid.
   - Voice: own recording, local TTS or cloned voice. Audio cleanup: ffmpeg, Adobe or none. Explain that Adobe uploads the audio.
4. Ask the person to drop the logo, font files and voice sample into the folder, or copy the paths they give you. The logo and the voice sample are optional: delete `brand.logo` if there is no logo, and `voice.ref` if the voice is not cloned. If they point to a website or design file, propose values from it and let them confirm.
5. Write `config.json` and `rules.md`. Only put a `command` provider in `config.json` if the person dictates the command. Never store API keys or passwords in the folder.
6. Verify: `python3 -m json.tool content-kit/config.json`, and that every file named in it exists. Show a summary.

`config.json` fields: `results` (`source`: csv, buffer, postiz or connector), `publish` (`provider`: manual, buffer or postiz), `research` (`topics`, `audience`, `watch`, `count`), `calendar` (`provider`: `none`/`file`/`notion`, `path`, `database`), `article` (`path`, `frontmatter`, `words`, `thread`), `language` (ISO code), `ideas` (`source`: `chat`/`folder`/`obsidian`/`notion`, plus `path`, `tag`, `database`, `page`, `filter`), `brand` (`name`, `handle`, `logo`, `badge`, `accent`, `ground`, `panel`, `line`, `ink`, `inkDim`, `sky`, `accentSoft`, `wash`, `codeBg`, `fontDisplay`, `fontBody`, `fontFiles[{family, weight, file}]`), `voice` (`provider`, `ref`, `voice`, `speed`, `command`), `cleanup` (`provider`, `command`), `transcription` (`provider`, `model`, `command`), `pronounce`. `accent`, `sky` and `ground` must be `#rrggbb`. When changing `accent`, set `accentSoft` and `wash` to the same color at 0.14 and 0.07 alpha.

The templates are designed for dark backgrounds with light text.
