# Pro English Trainer · 專業英文訓練所

[繁體中文說明](README.zh-TW.md)

A workplace-English trainer for Taiwanese professionals. It runs entirely in the browser as a static site (no server, no build step, no account): progress stays in your browser, and the optional AI features call Claude with **your own Anthropic API key**.

- 10 professional fields, **4,151 words**, each tagged with a CEFR level and ordered from A2 to C1 in 6-word lessons
- Spaced-repetition review, flashcards, sprint, spelling, listening and matching drills
- Situational listening (meetings, phone calls, presentations) with multi-speaker playback
- Reading (specs, emails, reports) with glossary highlighting, and writing tasks graded by AI
- 32-unit grammar course (A2–C1) with explanations, common mistakes and exercises
- Level test with CEFR result and TOEIC reference range, daily plan, weak-spot analysis, weekly report
- AI coach: spoken or typed role-play, sentence grading, email polishing, word explanations
- Pronunciation scoring by comparing what the browser's speech recognizer heard with the target sentence

All UI text is in Traditional Chinese (Taiwan); the learning content is in English.

## Fields

| Field | Words | Field | Words |
|---|---:|---|---:|
| Business & Workplace | 376 | Software & AI | 386 |
| Email & Meetings | 530 | Project & Quality | 371 |
| Networking & Data Center | 396 | Finance | 373 |
| Test Automation & Manufacturing | 459 | Healthcare | 443 |
| Semiconductor & Electronics | 435 | Business Travel | 379 |

Each field also has 3 listening passages, 3 reading passages and 3 writing tasks.

## Quick start

**Use it online:** open the GitHub Pages site of this repository (for example `https://<your-account>.github.io/pro-english-trainer/`).

**Run it locally:**

```bash
git clone https://github.com/<your-account>/pro-english-trainer.git
cd pro-english-trainer
python3 -m http.server 8080        # or: npm run serve
# open http://localhost:8080
```

Serve it over HTTP rather than double-clicking `index.html`: browsers block the AI module and the microphone on `file://` pages.

## AI features (optional)

Everything except the AI features works without a key. To turn AI on:

1. Create an API key in the Claude Console (<https://platform.claude.com/>, **API keys**). A dedicated key with a monthly spend limit is strongly recommended.
2. In the app, open **紀錄** (Stats) → **AI 設定** (AI settings), paste the key and press **儲存 key**, then **測試連線** to check it.
3. Pick a model. Usage is billed to your Anthropic account:

| Model | Price per 1M tokens (input / output) | Notes |
|---|---|---|
| `claude-opus-5-6` (default) | $4 / $20 | Best feedback quality. Requires 30-day data retention, so organizations on zero data retention should pick another model. |
| `claude-sonnet-5-6` | $2 / $10 | About half the cost. |
| `claude-haiku-5-5` | $0.10 / $0.50 | Cheapest and fastest. |

Prices are Anthropic's list prices at the time of writing; check the Console for current pricing and your actual usage.

Requests use adaptive thinking with `effort` set to `low` for chat and `medium` for grading and reports. On Opus and Sonnet the request enables server-side fallbacks (`server-side-fallback-2026-07-01`, `fallbacks: "default"`), so a safety refusal is answered by another model instead of failing.

### Security and privacy

Read this before saving a key:

- The key is stored **in plain text in this browser's `localStorage`** and is sent only to `https://api.anthropic.com`, directly from your browser. This site has no server and never receives it.
- Anyone who can use this browser profile, a malicious browser extension, or a tampered copy of the page could read the key and spend your credit. Do not save a key on shared or public computers.
- `localStorage` is shared by every page on the same origin. On GitHub Pages that origin is `https://<account>.github.io`, so other Pages sites published under the same account can read the key. Host this app on an account or custom domain that serves only sites you trust.
- Use a dedicated key with a spend limit, press **清除 key** when you are done, and revoke the key in the Console if you think it leaked.
- When you use an AI feature, what you typed (chat messages, writing, learning statistics) is sent to Anthropic for processing.
- Learning progress never leaves the browser. Use **複製進度備份** / **匯入備份** to move it between browsers. Backups do not contain the API key.
- Speech recognition uses the browser's built-in engine. In Chrome and Edge the audio is processed by the browser vendor's online service.
- Fonts are loaded from Google Fonts.
- The page ships a strict Content Security Policy: scripts only from this site, network requests only to `api.anthropic.com`.

See [SECURITY.md](SECURITY.md) for details and how to report a vulnerability.

## Browser support

| Feature | Chrome / Edge | Safari | Firefox |
|---|---|---|---|
| Lessons, review, drills, reading, grammar, stats | ✓ | ✓ | ✓ |
| Listening and read-aloud (speech synthesis) | ✓ | ✓ | ✓ |
| Voice input, pronunciation scoring, voice chat | ✓ | ✓ (macOS / iOS) | ✗ — use typing |
| AI features (with your key) | ✓ | ✓ | ✓ |

Voice quality depends on the voices installed on your device.

## Project structure

```
index.html            page, styles, script order, Content Security Policy
platform.js           standalone platform layer: AI via your key, Web Speech, local storage
core.js               data model, state, storage, voice, AI wrapper, quiz helpers
learn.js              home, learning path, lessons, placement, level test, review
practice.js           drills and pronunciation scoring
skills.js             listening, reading, writing, grammar
coach.js              AI coach: role-play, sentence grading, polishing, word explanations
stats.js              stats, plan, reports, AI settings, backup
main.js               routing and event delegation
table-labels.js       mobile table labels
words.js              original 36 words per field + role-play scenarios
data/*.js             generated from content/ — do not edit by hand
content/*.json        editable word lists, passages and grammar units
vendor/               bundled official Anthropic SDK (Apache-2.0)
scripts/              data build, content validators, SDK bundler
tests/                end-to-end tests (jsdom) and SDK integration tests
docs/DEPLOY.md        GitHub Pages deployment, verification and rollback
```

## Development

Requirements: Node.js 20+ and Python 3.10+.

```bash
npm ci                 # installs jsdom, esbuild and the SDK for tests and bundling
npm test               # 189 end-to-end checks + 29 SDK integration checks, no network needed
npm run check          # data consistency + content validation + tests + sensitive-content scan (same as CI)
npm run scan -- --deny "name1,name2"   # also look for your own list of names before publishing
```

Editing content:

1. Edit `content/<field>.json` or `content/grammar.json`.
2. `npm run build:data` to regenerate `data/*.js`.
3. `npm run validate` and `npm test`.

Upgrading the SDK: change the `@anthropic-ai/sdk` version in `package.json`, run `npm install`, `npm run build:sdk`, then `npm test`.

The app code is shared with a version that runs inside claude.ai. `platform.js` provides the same `window.claude.use(name)` interface (`sample`, `dictation`; `tts`, `db` and `user` return `null`), so the rest of the code needs no changes.

## Deploying your own copy

See [docs/DEPLOY.md](docs/DEPLOY.md) for GitHub Pages setup, a post-deploy checklist and rollback steps.

## License

[MIT](LICENSE) © 2026 Austin Chang. The bundled Anthropic SDK in `vendor/` is licensed under Apache-2.0 (see `vendor/anthropic-sdk.LICENSE`).

Word lists, example sentences, passages and grammar units were written with AI assistance and checked by automated validators. They are learning material, not professional, medical or legal advice.
