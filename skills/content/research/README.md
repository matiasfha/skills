# research

Finds and ranks content ideas for your topics and audience, each with dated sources, and saves the ones you pick to your calendar.

Ask: "Find me five ideas about AI-assisted code review".

Configure in `content-kit/config.json`:

```json
"research": { "topics": ["TypeScript", "AI agents"], "audience": "developers", "watch": ["https://example.com/feed.xml"], "count": 5 }
```

**Needs:** an agent with web search. **Status:** not yet tested in a full run with an agent.
