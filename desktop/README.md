# Twin desktop starter

The real app the prototype points to. Electron window that stays on top, a
local AI planner, and on-device detection of which app is in front.

## Run it

```
npm install
npm start          # opens Twin
npm test           # planner + watcher tests, no Electron needed
```

## Local AI (optional)

1. Install Ollama from ollama.com.
2. `ollama pull llama3.2:3b` (about 2 GB; runs on most laptops from 2020 on).
3. Start Twin. Planning now runs on your computer.

If Ollama is not installed, not running, slow (over 8 s) or returns junk, Twin
uses the built-in rule planner instead. The user never sees an error. Change
the model with `TWIN_MODEL=qwen2.5:3b npm start`.

## Privacy, by design

- `src/watcher.js` reads the front window's app name and title every 3 s,
  checks it against the "counts as work" list, and keeps only work / drift.
  Titles are never stored or sent.
- After 90 s of drift it sends one quiet "save your place?" nudge, once.
- macOS asks for Screen Recording permission the first time (needed to read
  window titles). Without it Twin still works, it just can't nudge.

## Files

| File | What it does |
|---|---|
| src/main.js | Window, IPC, starts the watcher |
| src/planner.js | Ollama first, rule planner fallback |
| src/watcher.js | Work / drift detection |
| src/preload.js | Safe bridge: `window.twinDesktop.plan(task)` |
| src/index.html | The v3 prototype page, to be wired to the bridge |

## Next steps for the team

1. In `src/index.html`, call `window.twinDesktop.plan()` when it exists instead
   of the browser planner, and listen to `onFocus` instead of `visibilitychange`.
2. Code-sign for macOS and Windows (Apple Developer $99/yr, Windows cert).
3. Phone app: Expo (React Native) reusing the planner; phones can't see other
   apps, so the phone version uses Focus/Screen Time hooks and check-ins only.
4. Jira and GitHub: OAuth with the user's own account to pull ticket text.
5. Calendar: Google and Microsoft OAuth, read-only, for hard stops.
