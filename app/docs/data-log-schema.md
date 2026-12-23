# Local tutor request log schema

The development API appends one UTF-8 JSON object per line to
`data/logs/YYYY-MM-DD.jsonl`. The directory is local-only and ignored by Git.
Logs contain participant-entered prompts and tutor responses; use only anonymous
study IDs and follow the study's approved access, storage, and retention policy.

Tutor request records have this shape:

| Field | Description |
| --- | --- |
| `schemaVersion` | Integer schema version (`1`). |
| `eventType` | `tutor_response` for model requests. |
| `timestamp` | ISO 8601 UTC time when the record is written. |
| `requestTimestamp` | ISO 8601 UTC time when the server accepted the request. |
| `sessionId` | Random ID created by the browser for the current page session. |
| `participantId` | Experimenter-assigned anonymous study ID. |
| `condition` | `sliders`, `physical`, or `text`. |
| `inputModality` | Same value as `condition`; physical records originate from USB serial knobs. |
| `model` | Configured Gemini model name. |
| `modelVersion` | Version reported by Gemini, or `null` when the service does not return one. |
| `temperature` | Configured Gemini temperature. |
| `request.userMessage` | Exact latest text entered by the participant. |
| `request.systemInstruction` | System instruction sent to Gemini, including dial directives in slider mode. |
| `request.contents` | Conversation history and latest user message sent to Gemini. |
| `request.dials` | Three integer dial values in slider or physical mode; `null` in text mode. |
| `request.directives` | Selected fixed dial directives; empty in text mode. |
| `measuredLatencyMs` | Time from request start through Gemini response, before padding. |
| `paddedLatencyMs` | Request time after enforcing the two-second minimum. |
| `response` | Gemini response text on success; `null` for an empty response and omitted when the API call fails. |
| `success` | Whether a non-empty tutor response was received and logged. |
| `error` | Error code for failed requests when available. |

`timestamp` marks when the log entry is persisted; latency values use a
monotonic timer and are durations in milliseconds.

Slider and physical-knob updates are also written as `dial_change` records with `timestamp`,
`sessionId`, `participantId`, `condition`, `dial`, `oldValue`, `newValue`, and
`inputModality` (`sliders` or `physical`). They are appended to the same daily JSONL file.
