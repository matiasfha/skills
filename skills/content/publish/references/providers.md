# Providers

Never ask for a password or token in chat or write one to a file. The creator connects the account or sets the variable.

## manual (default)

`export.mjs` already made one folder per post with `text.txt`, the media and a `checklist.md`. Give it to the creator.

## buffer

Buffer connector. `get_account`, then `list_channels`; never guess a channel id. Check `list_posts` for the same post. Upload media with `upload_asset` or `upload_client_file`, then `create_post` with a custom scheduled time and `dueAt` with its offset.

## postiz

Open source, hosted or self-hosted. `npm install -g postiz`; the creator runs `postiz auth:login` or sets `POSTIZ_API_KEY` (and `POSTIZ_API_URL` if self-hosted).

```bash
postiz integrations:list            # channel ids
postiz posts:list                   # already there?
postiz upload <file>                # use the returned path in -m
postiz posts:create -c "<text>" -s "<ISO date>" -m "<paths>" -i "<id>"
```

`posts:create` schedules by default; `-t draft` saves a draft. Some platforms need `--settings`: run `postiz posts:create --help` and the Postiz docs. Pass text safely (a JSON file with `--json` for quotes or line breaks).
