# Twin

An AI body double for focused work. Tell Twin what you're avoiding, get one
tiny first step, and a small companion works beside you, checks in quietly,
nudges when you drift, and writes a recap so tomorrow starts easy.

## What's here

| Folder | What it is |
|---|---|
| `web/` | Clickable prototype (single HTML file). Open `web/index.html` in a browser. |
| `desktop/` | Electron desktop starter: local AI planning via Ollama (falls back to built-in rules) and on-device drift detection. See `desktop/README.md`. |

Run the desktop tests (no Electron needed):

```
cd desktop && npm install && npm test
```

## Features in the prototype (v3)

- Start from a task, a pasted Jira/GitHub ticket, or a JEE chapter
- Quiet check-ins (off, pulse, text, voice), hold-on pause, keep-going prompt
- Project memory and a progress summary you choose to share
- Private mode: planning stays on the device
- Hard stops and `.ics` calendar import with warnings
- JEE mode with a silent 3-hour mock test and score log; Hinglish companion
- Comfort settings (larger text, easy-read font, low stimulation), phone layout
- Campus admin preview (sample data, groups under 10 hidden)

## Privacy rules

Window titles never leave the device. Camera is optional and processed on
device. Universities only ever see group totals, never a person.

## Contributing

`main` holds the current build. New features go on their own branch
(`feat/<name>`) and merge through a pull request.
