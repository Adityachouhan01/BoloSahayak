# BoloSahayak
Your voice. Your city. Your services.

A single-flow civic complaint prototype for India. It records complaints locally, **not with municipal authorities**. No keys, accounts, or paid services.

## Start
With Docker: `docker compose up --build`, then open http://localhost:3000.
Without Docker (Node 24+): `npm install`, `npm run build`, then `npm start`. For frontend development use `npm run dev` while the API is running.
SQLite data persists in ./data locally or in the Compose volume.

## Demo
1. Choose Hinglish, Hindi or English.
2. Tap the microphone and describe a road, light, garbage or water issue. Review and send the transcript; typing is always available.
3. Provide city and area. Review the spoken and displayed summary.
4. Confirm, edit or cancel. Confirmation creates a persistent, unique reference.
5. Use GET /api/complaints/:reference to verify the saved sample.

Speech support varies by browser, installed voices, network and permissions; Hinglish is best effort. Browser recognition may process speech through the browser provider. Local fallback records a short clip in browser memory and discards it after transcription. The backend receives only the submitted text. Avoid sensitive personal information.

## Test
`npm test` runs conversation and API tests. `npm run build` builds React. After installing Chromium via `npx playwright install chromium`, run `npm run test:e2e`.

### Local microphone fallback
If browser recognition reports a network error, the same microphone button switches to local recording. Speak after the listening message appears, then tap the microphone again to transcribe (30-second limit). Review the text and send it as usual. Local mode uses a bundled quantized multilingual Whisper Tiny model in a browser worker. In this mode audio stays in browser memory. Initial loading and transcription time depend on the device.
Model source: https://huggingface.co/Xenova/whisper-tiny (OpenAI Whisper, MIT). The repository includes the browser runtime and model assets.

