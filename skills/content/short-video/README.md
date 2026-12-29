# short-video

Vertical shorts (TikTok, YouTube Shorts, Reels) from an idea, a post or your notes. 1080×1920, 40–58 s, animated scenes, word-by-word captions, no camera needed.

## How it works

1. Reads the source and summarizes it.
2. Writes the script and storyboard in your style. **You approve.**
3. Voice: you record the narration (default), or it uses local TTS or your cloned voice. Pauses are shortened and captions follow your script.
4. Cleans the audio, times the captions and builds the scenes.
5. Shows a preview. **You approve.**
6. Renders the MP4 and runs a separate review pass over it.
7. Writes the text for each platform. It does not publish.

Optionally tracks each piece in a content calendar (Markdown file or Notion).

## Use it

Run `setup-content-kit` once, then ask:

- "Make a short from https://example.com/post"
- "Make a short from my Obsidian note on caching"
- "Take the next idea from Notion"
- "Here is my script, keep the wording"

## Requirements

| Needed | For |
| --- | --- |
| Node 22+, FFmpeg | Scripts and rendering |
| [HyperFrames](https://github.com/heygen-com/hyperframes) skill: `npx hyperframes skills update` | HTML to MP4, TTS, transcription |
| Python 3 with `numpy scipy soundfile` | Optional music bed |
| Python 3.10–3.12 with `qwen-tts soundfile` or `chatterbox-tts` | Optional voice cloning |
| Notion or Adobe connector | Optional Notion source or Adobe audio cleanup |

A model with vision helps: it can check the scene snapshots before rendering.

## Configuration

Everything personal goes in `content-kit/`, in your project or in `~/.config/content-kit`:

```text
content-kit/
  config.json   # language, brand colors and fonts, idea source, providers
  rules.md      # your voice, tone, calls to action, words to avoid
  samples/      # texts that sound like you
  logo.png
  voice-ref.wav # only for voice cloning
  voice-ref.txt # its transcript (Qwen3-TTS)
  hand/         # optional: your handwriting and strokes
```

Details: [providers](references/providers.md), [idea sources](references/sources.md), [scene templates](references/templates.md), [storyboard format](references/storyboard.md), [hand-drawn accents](references/accents.md).

## Limits

- Scene templates are designed for dark backgrounds and developer topics (code, terminal, flows).
- A recording is aligned to the script word by word, so stay close to it.

## Status

Tested: the scripts, with local TTS and with a recorded audio file, through rendering; voice cloning with Qwen3-TTS and Chatterbox on a single scene. Not yet tested: a full run driven by an agent, a whole video with a cloned voice, Adobe cleanup, and the Notion and Obsidian sources.

## Third-party

[HyperFrames](https://github.com/heygen-com/hyperframes) (Apache 2.0), [GSAP](https://gsap.com/standard-license) (its own license, loaded from jsDelivr), Fira Code (SIL OFL, included), [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS) (Apache 2.0, optional), [Chatterbox](https://github.com/resemble-ai/chatterbox) (MIT, optional).
