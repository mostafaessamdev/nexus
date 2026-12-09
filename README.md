# NEXUS

An AI visual assistant for blind and low-vision people. Point a phone camera at something and NEXUS describes it, reads the text in it out loud, or answers a question about it.

Built as a real product, not a mockup: real camera access, real on-device OCR, real vision model calls, real speech output, and error states that tell you what actually went wrong.

![NEXUS landing page](docs/screenshots/landing.png)

## What it does

**Explore** describes a scene in one spoken summary plus a short spatial detail and a list of things worth knowing and where they are.

**Read** extracts text from a photo with Tesseract running on the device (Arabic and English), shows the recognition confidence, and reads it aloud. When the photo is too rough for OCR, one tap sends it to the vision model instead.

**Ask** answers a question about the photo, by typing or by voice, and speaks the answer back.

![NEXUS dashboard in Arabic](docs/screenshots/dashboard-ar.png)

## The problem

Most of the world is written in a form not everyone can reach: signs, labels, prescriptions, screens, forms, apartment numbers. Most reading tools assume someone who can see is nearby. NEXUS turns the camera itself into the reading and describing tool, and it assumes from the first line of code that sound is the interface, not the fallback.

## Architecture

```
 browser (React + TypeScript + Vite)
 ├── camera        getUserMedia, torch, front/back switch, frame grab to JPEG
 ├── OCR           tesseract.js worker, Arabic + English data served from the app itself
 ├── speech out    device voices via SpeechSynthesis, chunked, with a real player
 ├── speech in     SpeechRecognition where the browser supports it
 └── POST /api/ai  describe | ask | read
                    │
                    ▼
 server (FastAPI, one endpoint)
 ├── validation     base64 + mime + size checks, question length, op allowlist
 ├── guardrails     per-IP rate limit, daily cap, request timeout
 ├── provider layer Gemini (default) or any OpenAI-compatible vision endpoint
 └── prompts        one system prompt per mode, output parsed into fields
```

One service serves both the built frontend and the API, so a deployment is a single URL and the model key never reaches the browser. The same FastAPI app is exposed as a Vercel Python function through `api/ai.py`.

## How the three modes work

**Explore** sends the frame with a system prompt that forbids invention, guessing identity, or giving safety-critical advice, and asks for a fixed three-field answer (`SUMMARY`, `DETAIL`, `ITEMS`). The server parses those fields tolerantly: if the model drifts from the shape, the raw text is still returned and still spoken, so the user never gets an empty screen because of a formatting miss.

**Read** runs OCR locally first. That keeps the common case fast, private, and free, and it means reading a menu works even with a bad connection. The model path exists as an upgrade for handwriting, curved surfaces and low light.

**Ask** keeps the captured frame and sends it with the question. The answer is spoken immediately and stays on screen.

## Accessibility decisions

- The screen is an aid; every result is also spoken, and every state change is announced through a live region.
- Targets are large, the layout is thumb-reachable on a phone, and the whole app works with a screen reader.
- Arabic is a first-class language, not a translation layer: full RTL layout, Arabic OCR data, Arabic speech, and an Arabic-first prompt.
- Text size, high contrast, reduced motion, speech rate and description length are all user settings, and they persist.
- Light and dark themes are both real, because some low-vision users need one and some need the other.
- Keyboard: `1` `2` `3` switch modes, `Space` captures, `Esc` goes back.

## Privacy and limits

- No account, no sign-up, no personal data collection.
- Photos are sent to the model and are not stored on the server.
- The model key lives in server environment variables.
- NEXUS is **not** a mobility aid. It does not do obstacle avoidance, and descriptions can be wrong. It must not be relied on for safety-critical decisions. The app says so on the landing page and in About.

## Run it locally

Requires Node 20+ and Python 3.10+.

```bash
git clone https://github.com/mostafaessamdev/nexus.git
cd nexus

# backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # then put your GEMINI_API_KEY in .env

# frontend
cd web
npm install
npm run build               # FastAPI serves web/dist
cd ..

uvicorn api.ai:app --port 8000
```

Open http://localhost:8000. For frontend work with hot reload, run `npm --prefix web run dev` (Vite proxies `/api` to `127.0.0.1:8080`, adjust in `web/vite.config.ts`) and run uvicorn alongside it.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | none | Server-side model key. Required unless a key is entered in the app. |
| `NEXUS_PROVIDER` | `gemini` | `gemini` or `openai` for any OpenAI-compatible vision endpoint. |
| `NEXUS_MODEL` | `gemini-3.5-flash` | Model id. Flash models are on the free tier; Pro models are not. |
| `GEMINI_API` | `generateContent` | Wire format: `generateContent` or `interactions`. |
| `OPENAI_API_KEY` / `OPENAI_BASE_URL` | none | Used when `NEXUS_PROVIDER=openai`. |
| `NEXUS_TIMEOUT` | `50` | Upstream request timeout, seconds. |
| `NEXUS_RATE_PER_MIN` | `15` | Per-client request limit, so a public link cannot burn a free tier. |
| `NEXUS_DAILY_CAP` | `400` | Daily request cap for the whole deployment. |
| `NEXUS_MAX_IMAGE_BYTES` | `6000000` | Rejects oversized frames before they reach the model. |
| `NEXUS_ALLOW_BROWSER_KEY` | `1` | Allows a key typed into the app's setup screen when the server has none. |

## Deploy

**Vercel** (what the live deployment uses): the repo is already configured. Import the project, keep the detected build settings, add `GEMINI_API_KEY` in the project's environment variables, deploy. `vercel.json` builds the frontend, serves it statically, and routes `/api/*` to the Python function in `api/ai.py`.

**Anywhere with Docker**:

```bash
docker build -t nexus .
docker run -p 8080:8080 -e GEMINI_API_KEY=your_key nexus
```

## Notes on the model layer

The Gemini provider supports two wire formats because both are real: `generateContent` (the default, and the one verified against a live key) and `interactions` (the newer surface the current docs recommend). The switch is `GEMINI_API`. Thinking is disabled for these calls after measuring that it added roughly 1,300 tokens and 7 seconds to a description without improving it. Capacity spikes on the free tier return `503`, which is surfaced to the user as "the model is busy" with a retry, never as a silent fallback to another model.

## Project structure

```
api/
  ai.py                     Vercel entrypoint, exposes the ASGI app
  nexus/
    main.py                 FastAPI app, validation, guards, response parsing
    config.py               environment configuration
    prompts.py              one system prompt per mode
    limits.py               rate limit and daily cap
    providers/              gemini, openai-compatible, shared protocol
web/
  src/
    components/             landing, dashboard, modes, settings, camera, player
    lib/                    camera, OCR, speech, API client, i18n, prefs, activity
    styles/index.css        design tokens and layout
```

## License

MIT. See [LICENSE](LICENSE).
