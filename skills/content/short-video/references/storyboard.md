# storyboard.json

```json
{
  "title": "An LLM predicts, it does not think",
  "slug": "llm-predicts",
  "source": "https://example.com/post",
  "voice": { "seed": 7, "keep": [], "lead": 0.15, "gap": 0.28 },
  "pronounce": { "kubectl": "cube control" },
  "captions": { "enabled": true, "maxWords": 4 },
  "music": { "file": "assets/music.wav", "volume": 0.25 },
  "scenes": [
    { "id": "s1", "template": "hook", "say": "Narrated sentence.", "props": { "text": "Screen text", "accent": ["text"] } }
  ]
}
```

- `id`: short and unique. `say`: what is narrated. In `recorded` mode its word count splits the take into scenes; `"words": N` overrides it.
- `voice`: `speed`, `voice` (tts), `hold` (seconds after the last word, default 1.4), `exaggeration`, `cfg`, `seed`, `keep` (clone), `align: "even"` (skip whisper in tts). Provider, reference audio and commands come from the content kit only.
- `pronounce`: written word to spoken form. Captions keep the written one.
- `brand`, `music`, `captions`, `pronounce` are optional. `brand` overrides the kit for this video.
- Scene duration follows the voice.
