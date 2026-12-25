# Providers

Set in `content-kit/config.json`. Every default is free and local except where noted.

| Step | `provider` | What it does |
| --- | --- | --- |
| voice | `recorded` (default) | Your own recording |
| | `tts` | Kokoro, local, through `hyperframes tts` |
| | `clone` | Chatterbox, local, from `voice.ref` (a file inside content-kit) |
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

```bash
python3 -m venv ~/.venvs/chatterbox && ~/.venvs/chatterbox/bin/pip install chatterbox-tts
export CHATTERBOX_PYTHON=~/.venvs/chatterbox/bin/python
```

- Python 3.10–3.12. The first run downloads about 2 GB of model weights from Hugging Face. `CHATTERBOX_CKPT=<dir>` uses a local checkpoint.
- Reference: 15–30 s of clean continuous speech, same mic and tone as your videos, saved in content-kit.
- Clone only your own voice, or one whose owner agreed. Outputs carry Resemble's inaudible watermark. Check whether the platform requires an AI label.
- Listen to the whole take: clones repeat or clip words. Change `seed` and use `keep` to redo single scenes.
