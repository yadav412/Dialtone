# DialTone tutor prototype

The React app provides two tutor-input conditions:

- **Sliders:** adjust language complexity, tone, and warmth from 0 to 10. The selected fixed directives are added to the tutor's system instructions for the next answer.
- **Text prompt:** send a free-text request without converting it into dial directives.

Both conditions use the same Gemini model, temperature, tutor instructions, chat history format, and minimum two-second response time. The Gemini API key stays in the local Node server and is never sent to the browser. The current model defaults to `gemini-2.5-flash`, matching the existing Gemini provider example.

## Run locally

1. Use Node.js 22 or later.
2. Copy `.env.example` to `.env` and set `GEMINI_API_KEY` to your Gemini API key. Keep `.env` private; it is git-ignored.
3. From this directory, run:

   ```sh
   npm ci
   npm run dev
   ```

4. Open the Vite URL printed in the terminal. Enter the assigned **anonymous participant ID** (never a name) to enable chat.

The development command starts both the Vite UI and the local Gemini API server. Without a configured key, the UI still loads and displays an explicit setup error when a message is sent.

## Study configuration

Set these values in `.env` and restart the app:

| Variable | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | unset | Server-only Gemini API key |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini model used in both conditions |
| `GEMINI_TEMPERATURE` | `0.7` | Shared generation temperature (0-2) |
| `GEMINI_TIMEOUT_MS` | `60000` | Gemini request timeout in milliseconds |
| `DIALTONE_API_PORT` | `3001` | Local API server port |
| `VITE_STUDY_CONDITION` | `sliders` | Initial condition (`sliders` or `text`) |

For local experimenter testing, open the app with `?experimenter=1` to show the condition switch. Switching conditions clears the visible conversation so the two conditions do not share chat history. A configured condition can also be previewed with `?condition=text` or `?condition=sliders`.

## Local study data

The API appends one JSONL record per model request under `data/logs/YYYY-MM-DD.jsonl`. Records include the anonymous participant and session IDs, condition, exact request sent to Gemini, directive text when sliders are active, model and temperature, response, success/error status, and measured/padded latency. The `data/` directory is git-ignored. These files contain conversation text; store and handle them according to the study's approved privacy and retention procedures.

See [docs/data-log-schema.md](./docs/data-log-schema.md) for the record schema.

## Development checks

```sh
npm test
npm run lint
npm run build
```
