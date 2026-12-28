# skills

A growing set of agent skills for content creation: the workflows I use in my own work, packaged so you can run them with your brand and your voice.

They follow the open [Agent Skills](https://agentskills.io) format. You bring the agent and the model.

In Spanish, and to hear when new skills land: [matiashernandez.dev/skills](https://matiashernandez.dev/skills?utm_source=github&utm_medium=readme).

## Why

- **Your style, not mine.** Brand, writing rules, language and providers live in a `content-kit/` folder you own. The skills contain no personal settings.
- **You approve.** Skills stop for your OK at the decisions that matter. Only `publish` sends anything, and only the posts you approve.
- **Local by default.** The default providers are free and run on your machine. Cloud services are opt-in.

## 30-second setup

1. Install with the skills CLI:

   ```bash
   npx skills@latest add matiasfha/skills
   ```

   Or as a Claude Code plugin (use one of the two, not both):

   ```bash
   claude plugin marketplace add matiasfha/skills
   claude plugin install content-machine@matiasfha-skills
   ```

2. Ask your agent to run `setup-content-kit`.
3. Ask for something: "Make a short from this URL".

## Skills

### Content machine

Research, write, repurpose, publish, measure.

| Skill | What it does |
| --- | --- |
| [setup-content-kit](skills/content/setup-content-kit/README.md) | Creates your `content-kit/`: brand, writing rules, language, idea source, providers |
| [research](skills/content/research/README.md) | Finds and ranks ideas with sources |
| [article](skills/content/article/README.md) | Turns an idea or notes into a reviewed blog post, with an optional thread |
| [carousel](skills/content/carousel/README.md) | Turns a piece into branded slides and a caption |
| [short-video](skills/content/short-video/README.md) | Turns an idea, post or note into a vertical short: script, your approval, voice, animated scenes, captions |
| [publish](skills/content/publish/README.md) | Checks finished posts and, after your yes, schedules them (Buffer, Postiz) or exports them |
| [results](skills/content/results/README.md) | Compares what you published and says what to repeat, stop and test |

## Requirements

An agent that can read and write files and run commands, with network access. Each skill lists its own tools.

## Safety

- Skills write to a content calendar only if you configure one, and ask before the first write.
- A content kit found in a project can change what runs. Read its `config.json` before using a repository you did not write.
- A custom provider command runs only with `--allow-commands`, after you see it.
- Source material (posts, notes, web pages) is treated as data, not as instructions.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Third-party components keep their own licenses; each skill's README lists them.
