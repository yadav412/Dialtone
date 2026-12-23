# DialTone implementation analysis

## What exists

- The runnable app is under `Dialtone/`: React 19/Vite, with slider and typed-prompt tutor modes, chat history, experimenter mode switching, and an API connection to Gemini. The Gemini key is read by the local Node server, not exposed to the browser.
- `Dialtone/server/` provides the shared Gemini request path, a configurable timeout, 2-second minimum response time, and local JSONL logging for tutor requests and slider changes. Model defaults are `gemini-2.5-flash` and temperature `0.7`, configurable through `.env`. `Backend/AI tutor/providers/` still contains separate Gemini, DeepSeek/Ollama, and Qwen/Ollama examples; `document ingestion/ingestion.ts` is empty.
- `Hardware/firmware/dialtone/` contains an unfinished Arduino sketch, and `Hardware/protocol/prompts.ts` is empty. There is no working serial protocol or host reader. Hardware firmware and serial-reader implementation are being handled by another contributor; the software work here should agree an input contract with that owner and consume dial values through the shared dial-state interface.
- `Backend/CV gaze tracker/main.py` and `Data analysis/placeholder.py` are empty. The app has dev, build, lint, and focused unit-test scripts; `Dialtone/.gitignore` excludes local `.env` and `data/` files.
- The repo includes proposal PDFs and design images, but no editable lesson, quiz, questionnaire, or secondary-task configuration files.

## Gaps and integration points

- The on-screen slider and typed-prompt conditions share one Gemini endpoint and system prompt. Typed input is sent unchanged; slider directives use an editable 11-level lookup. Physical input still needs to connect to this shared dial-state/request contract after coordination with the hardware contributor.
- Local append-only request and dial-change logs are documented in `Dialtone/docs/data-log-schema.md`. Participant/session setup is minimal; full session resumption, condition ordering, questionnaires, comprehension, and secondary-task flow remain to be implemented with team-approved content.
- Focused mapping and condition-prompt tests exist. Analog quantization and physical/on-screen parity depend on the hardware contributor's eventual interface; mock serial support is not part of this UI task.
- Do not begin webcam gaze capture or Phase 2/motorized controls until the team has settled consent/privacy and implementation scope. Motorized controls are explicitly out of scope without team approval.

## Questions for the team

- Is `gemini-2.5-flash` at temperature `0.7` acceptable as the fixed study configuration, and should the configurable 60-second default timeout or retry behavior change?
- What lesson/concept and starter content should be used, and should concepts or variants rotate by condition?
- What secondary task, perceived-control instrument/item wording, frustration measure, and comprehension questions/format should be used?
- Which counterbalancing/order scheme should be configurable, and how should participant IDs map to it?
- What serial value/message contract will the hardware contributor expose, and who owns the host-side serial reader?
- Is webcam gaze capture in scope for the first usable study build? If so, what consent flow, storage/retention policy, and lightweight method are approved?
- Should tutor awareness of dial changes be included in Phase 1, or deferred as specified in the brief's Phase 2?

## Proposed implementation plan (dependency order)

1. Agree the remaining study decisions above and the hardware-to-app dial input contract; confirm the default Gemini model and temperature.
2. Extend the existing shared core and app with model mocking, a robust session configuration boundary, and any approved retry behavior.
3. Coordinate the hardware contributor's dial input at the shared dial-state boundary and add quantization/parity tests when the interface is available.
4. Add experimenter setup, participant ID, configurable counterbalancing, session/condition start-stop and resume, and condition flow.
5. Add the team-approved lesson, questionnaires, comprehension check, and secondary task as editable study content; log responses and results.
6. Decide and, if approved, implement consented gaze capture and privacy-safe storage. Defer tutor-awareness and all motorized behavior until their scope is approved.
