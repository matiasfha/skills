# Contributing

- One skill per folder: `skills/<category>/<name>/` with `SKILL.md` (for the agent) and `README.md` (for people).
- Register it in `.claude-plugin/plugin.json` and in the root README table.
- Write skills in English; the output language comes from the content kit.
- No personal data, account ids, database URLs or keys. Anything personal belongs in the user's content kit.
- A skill never publishes or sends without the user's explicit yes.
- Before a pull request: `claude plugin validate .` and `skills-ref validate skills/<category>/<name>`.
