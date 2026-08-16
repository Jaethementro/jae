# Y.E.AH Foundation VA Honors 8 — Cloudflare AI Edition

This build fixes the live-AI problem in the earlier standalone package.

## Why the old AI did not work
Opening `index.html` directly starts only the browser portion of the app. The old `/api/tutor` route lived in a separate Node server, so the browser could not reach live AI unless that server was running and had an API key.

## What changed
This edition combines the website and the AI API in **one Cloudflare Worker deployment**:
- Static Y.E.AH learning app is served from `public/`.
- `/api/tutor` runs on Cloudflare Workers AI.
- No OpenAI API key is embedded in the browser.
- The AI binding is configured in `wrangler.jsonc`.
- The tutor attaches learning links only from a curated educational resource library.
- Current model: `@cf/meta/llama-3.1-8b-instruct-fast`.

## Fastest permanent deployment
You need a free Cloudflare account and Node.js on a computer.

1. Extract this ZIP.
2. Open Terminal / PowerShell in the extracted folder.
3. Run:

```bash
npm install
npx wrangler login
npm run deploy
```

4. The login command opens Cloudflare in your browser. Approve the connection.
5. `npm run deploy` publishes the entire app and AI tutor to a `*.workers.dev` URL.
6. Open that URL and choose **AI Study Coach**. Status should show **Cloudflare AI connected**.

No separate AI API key is required because the deployment uses the Cloudflare Workers AI binding.

## Local test
```bash
npm install
npm run dev
```
Then open the local URL Wrangler displays, normally `http://localhost:8787`.

## Educational resource policy
The server—not just the prompt—controls the resources attached to AI tutor responses. Curated domains include Virginia Department of Education, Khan Academy, Desmos, CK-12, ReadWriteThink, Project Gutenberg, NASA, Smithsonian Learning Lab, Library of Congress, and PBS LearningMedia.

## Free-plan note
Cloudflare Workers AI includes a daily free allocation. If the free AI allocation is exhausted, AI calls will fail until the allocation resets or the account is upgraded. The core lessons and locally stored student progress still work.
