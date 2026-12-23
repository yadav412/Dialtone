# DialTone tutor prototype

The React app provides three tutor-input conditions:

- **Sliders:** adjust language complexity, tone, and warmth from 0 to 10. The selected fixed directives are added to the tutor's system instructions for the next answer.
- **Physical knobs:** connect the Arduino-compatible DialTone device over USB serial. The same three 0–10 dial values and directives are used as in slider mode.
- **Text prompt:** send a free-text request without converting it into dial directives.

All conditions use the same Gemini model, temperature, tutor instructions, chat history format, and minimum two-second response time. Physical and slider conditions use the exact same dial-to-directive mapping. The Gemini API key stays in the local Node server and is never sent to the browser. The current model defaults to `gemini-3.8-flash`.

## Run locally

1. Use Node.js 22 or later.
2. Copy `.env.example` to `.env` and set `GEMINI_API_KEY` to your Gemini API key. Keep `.env` private; it is git-ignored.
3. From this directory, run:

   ```sh
   npm ci
   npm run dev
   ```

4. Open the Vite URL printed in the terminal. Enter the assigned **anonymous participant ID** (never a name) to enable chat.

## Physical knob setup

1. Connect the three potentiometers to analog pins A0 (complexity), A1 (tone), and A2 (warmth), with the board's normal power and ground connections.
2. Flash `Hardware/firmware/dialtone` to an Arduino-compatible board. The firmware streams one JSON line of raw 10-bit ADC values every 50 ms at 115200 baud.
3. Use Chrome or Edge on localhost (or HTTPS). Open `?experimenter=1`, select **Physical knobs**, and choose **Connect device**. The browser asks for serial-port permission.
4. The frontend smooths readings and debounces 0–10 changes before updating the on-screen dial indicators and recording dial-change events. The indicators are read-only; turn the physical knobs to change them. Disconnect the device before changing input conditions.

The development command starts both the Vite UI and the local Gemini API server. Without a configured key, the UI still loads and displays an explicit setup error when a message is sent.

## Study configuration

Set these values in `.env` and restart the app:

| Variable | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | unset | Server-only Gemini API key |
| `GEMINI_MODEL` | `gemini-3.8-flash` | Gemini model used in both conditions |
| `GEMINI_TEMPERATURE` | `0.7` | Shared generation temperature (0-2) |
| `GEMINI_TIMEOUT_MS` | `60000` | Gemini request timeout in milliseconds |
| `DIALTONE_API_PORT` | `3001` | Local API server port |
| `VITE_STUDY_CONDITION` | `sliders` | Initial condition (`sliders` or `text`) |

For local experimenter testing, open the app with `?experimenter=1` to show the condition switch. Switching conditions clears the visible conversation so conditions do not share chat history. A configured condition can also be previewed with `?condition=text`, `?condition=sliders`, or `?condition=physical`.

## Local study data

The API appends one JSONL record per model request under `data/logs/YYYY-MM-DD.jsonl`. Records include the anonymous participant and session IDs, condition, exact request sent to Gemini, directive text when sliders are active, model and temperature, response, success/error status, and measured/padded latency. The `data/` directory is git-ignored. These files contain conversation text; store and handle them according to the study's approved privacy and retention procedures.

See [docs/data-log-schema.md](./docs/data-log-schema.md) for the record schema.

## Development checks

```sh
npm test
npm run lint
npm run build
```
