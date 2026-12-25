# publish

Checks your finished posts, shows them to you, and after your yes schedules them or exports them to post by hand.

Ask: "Schedule this week's short for Tuesday 13:00".

```json
"publish": { "provider": "manual" }
```

| Provider | What you need |
| --- | --- |
| `manual` | Nothing |
| `buffer` | A Buffer connector in your agent |
| `postiz` | The [Postiz](https://postiz.com) CLI, hosted or self-hosted |

**Needs:** Node 22+. **Status:** the check and manual export are tested. Buffer, Postiz and a full agent run are not.
