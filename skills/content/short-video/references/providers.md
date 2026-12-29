# Providers

Set in `content-kit/config.json`. Every default is free and local except where noted.

| Step | `provider` | What it does |
| --- | --- | --- |
| voice | `recorded` (default) | Your own recording |
| | `tts` | Kokoro, local, through `hyperframes tts` |
| | `clone` | Local clone from `voice.ref` (a file inside content-kit). `voice.engine`: `qwen` (default) or `chatterbox` |
| | `command` | Your program: `["my-tts", "{in}", "{out}"]`; `{in}` is a text file, `{out}` the WAV to write |
| cleanup (recordings) | `ffmpeg` (default) | High-pass and noise reduction |
| | `adobe` | Adobe Enhance Speech, run by the agent through the Adobe connector. Uploads your audio to Adobe and needs an Adobe account |
| | `none` | Use the file as is |
| | `command` | `{in}` audio, `{out}` cleaned WAV |
| transcription (caption timing) | `whisper` (default) | Local, through `hyperframes transcribe`; `model` sets the size |
| | `command` | `{in}` audio, `{out}` JSON `[{ "text", "start", "end" }]` |
| | `even` | No model: spreads words by length. Rough |

Paid or cloud APIs go through `command`. Keep API keys in environment variables, never in content-kit.

## Voice cloning (optional)

| `voice.engine` | Model | Needs |
| --- | --- | --- |
| `qwen` (default) | Qwen3-TTS 0.6B-Base (Apache 2.0). Chinese, English, French, German, Italian, Japanese, Korean, Portuguese, Russian, Spanish | Reference audio and its exact transcript |
| `chatterbox` | Chatterbox Multilingual (MIT) | Reference audio |

```bash
# Qwen3-TTS
python3 -m venv ~/.venvs/qwen-tts && ~/.venvs/qwen-tts/bin/pip install qwen-tts soundfile
export QWEN_PYTHON=~/.venvs/qwen-tts/bin/python
# Chatterbox
python3 -m venv ~/.venvs/chatterbox && ~/.venvs/chatterbox/bin/pip install chatterbox-tts
export CHATTERBOX_PYTHON=~/.venvs/chatterbox/bin/python
```

- Python 3.10–3.12. The first run downloads the model from Hugging Face. `voice.model` (content-kit only) picks another Qwen3-TTS checkpoint; `CHATTERBOX_CKPT=<dir>` uses a local Chatterbox one.
- Reference: 15–30 s of clean continuous speech, same mic and tone as your videos, saved in content-kit. It must end on a pause, or Qwen3-TTS may repeat its last words in every take.
- Transcript (Qwen3-TTS): same file name with `.txt`, for example `voice-ref.txt`, with the words exactly as spoken.
- On CPU, expect each take to need several times its own length. Chatterbox adds `exaggeration` and `cfg`; `seed` and `keep` work with both.
- Clone only your own voice, or one whose owner agreed. Check whether the platform requires an AI label. Chatterbox outputs carry Resemble's inaudible watermark.
- Listen to the whole take: clones repeat or clip words. Change `seed` and use `keep` to redo single scenes.
