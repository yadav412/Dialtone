# DialTone: Implementation Brief for Coding Agent

## 0. How to start (do this first)

A backbone of the project already exists in this repo. **Before writing any code:**

1. Explore the repo and read the README, entry points, config, dependencies, and any existing LLM, UI, serial/hardware, or logging code.
2. Write a short `ANALYSIS.md` covering: what exists, what is missing relative to this brief, and where each new piece should plug in.
3. Propose a plan (a task list ordered by dependency) and flag conflicts between this brief and the existing code. **Prefer extending the existing architecture over rewriting it.** This is a collaborative project, so use small, focused commits and branches, avoid sweeping refactors or reformatting, and do not change shared interfaces without noting it in the PR or commit message.

If the paper and the existing code disagree, or something below is marked **OPEN**, do not guess silently. List it in `ANALYSIS.md` as a question for the team.

## 1. What the project is

**DialTone** is a prototype plus within-subjects user study (N = 12) from SFU (Isabelle Kwan, Yadav Singh). Students learn a hard concept from an LLM tutor and steer the tutor with three behavioral dials.

**Research question:** Do physical controls change students' sense of agency over an AI tutor, compared with equivalent on-screen sliders and with typed prompts? Is the effect different for relational dials (tone, warmth) than for the cognitive dial (complexity)?

**Core design principle:** the *only* thing that differs between conditions is the **input modality**. Everything downstream (model, temperature, parameter-to-prompt mapping, latency) must be identical.

## 2. The three dials (the AI-tutor parameters)

| Dial | Low end | High end | Type |
|---|---|---|---|
| Language complexity | layman | technical | cognitive |
| Tone | strict | relaxed | relational |
| Warmth | distant | empathetic | relational |

- Each dial has **11 discrete levels, 0 to 10**.
- Each level maps to a **fixed style directive** injected into the LLM prompt (e.g. a lookup table of text per dial and level). Keep this mapping in one config or data file so it is easy to edit and review.
- Dial values are **continuous in feel, always visible, and take effect on the next response**.

## 3. The three experimental conditions

All three feed the same parameter pipeline.

1. **Physical knobs.** A three-knob box (rotary potentiometers) connected over **USB serial** (microcontroller, likely Arduino-style). Needs firmware or a sketch if not already in the repo, a serial reader on the host that quantizes the analog reading to 0 to 10 with smoothing and debounce, and a clear disconnect/error state.
2. **On-screen sliders.** Three UI sliders with the **same range, step, and numeric readout** as the knobs. The readout should match whatever the knob condition shows.
3. **Typed prompt only.** No dials. The student types free-text instructions (e.g. "explain it simpler"), which are **passed to the model unchanged**, with no mapping to directives.

**Matching requirements (critical for study validity):**
- Same LLM, same model version, same temperature across all conditions.
- **Response latency padded to a fixed 2 seconds** in every condition (if the real response arrives sooner, wait; if later, log it).
- Same tutor system prompt, same UI layout around the chat, same visual style.
- Condition is selected by config or experimenter control, not by the participant.

## 4. The tutor session

- Participant works through a **hard concept** with the LLM tutor in a chat UI. Concept and starter content: **OPEN**. Check whether the repo already has material. Make the concept/lesson content swappable via config.
- Keep a conversation history and send the current dial state (or directive text) with each request.
- **Secondary task** runs during the session so performance can be measured. Type of task: **OPEN** (needs team decision; see Section 7).
- **Comprehension check** after each condition (quiz or short test). Questions/format: **OPEN**. Make questions loadable from a file.

## 5. Study protocol the software must support

- **Within-subjects**: each participant experiences all 3 conditions. Implement **counterbalanced condition ordering** (e.g. Latin square or randomized order per participant ID; the paper does not state the scheme, so confirm with the team and make it configurable). Ensure different concepts or topic variants per condition if used, to avoid carry-over.
- **Experimenter/admin panel or CLI** to set participant ID, condition order, current condition, and start/stop a session.
- Per-condition flow: instructions, tutor session with secondary task, questionnaires, comprehension check.

### Measures to collect or support
- **Perceived control, per dial** (questionnaire; the paper cites self-report agency scales, but the exact instrument is **OPEN**).
- **Frustration** (self-report).
- **Comprehension** (post-task test).
- **Secondary-task performance** (accuracy and/or reaction time).
- **Webcam-based gaze** (e.g. where on screen the participant looks, to capture attention on the knobs vs the screen). Approach and library: **OPEN**. Prefer a lightweight solution, log raw output plus timestamps, and handle consent and privacy (see Section 8).

Questionnaires can be embedded in the app or linked out; check what the backbone does and keep the item wording in editable files.

## 6. Phase 2 (exploratory, lower priority, build after Phase 1 works)

- **Tutor awareness manipulation:** toggle whether the tutor **acknowledges dial adjustments** (e.g. "Got it, I'll be warmer"), via a system-prompt flag. The observable outcome is how user behavior changes.
- **AI-initiated (motorized) adjustments:** the paper lists these as exploratory contribution (3). Motorized knobs need hardware (servo/motorized pots) and may be out of scope for software. **Do not start this without asking the team.** At minimum, design the dial-state layer so that an AI-initiated change could be pushed to the UI sliders and, later, to hardware.

## 7. Logging and data (important)

Log everything with timestamps and participant/condition IDs, to local files (CSV or JSONL):
- Every dial change (dial, old value, new value, time, input modality).
- Every typed prompt and every LLM response, including the directive or prompt actually sent, model, temperature, and measured vs padded latency.
- Secondary-task events and results.
- Questionnaire and comprehension responses.
- Gaze samples (if implemented).
- Condition start/end events.

Use a single synchronized clock source so streams can be aligned afterwards. Make the log schema documented in a `docs/` file.

## 8. Non-functional requirements

- **Reproducibility:** pinned dependencies, a documented setup, and a one-command run. Config (model, temperature, API key via env var, serial port, condition order) must live in a config file or env, never hardcoded.
- **Robustness for live sessions:** graceful handling of serial disconnects, API errors/timeouts, and ability to resume a session without losing logs.
- **Privacy and ethics:** webcam and logged data from human participants implies consent flow and anonymized IDs. Do not log names. Do not commit API keys or participant data to the repo. Add data directories to `.gitignore`.
- **Testing:** unit tests for the dial-to-directive mapping and the knob quantization; a mock serial device and a mock LLM so the pipeline can be tested without hardware or API calls.
- **Dial parity test:** an automated check that for the same dial values, the physical and on-screen conditions produce the **identical** prompt sent to the model.

## 9. Suggested build order

1. Repo analysis and `ANALYSIS.md`.
2. Shared core: dial state model, directive mapping config, LLM client with fixed temperature and 2 s latency padding, logging.
3. On-screen slider condition (easiest end-to-end path), plus typed-prompt condition.
4. Physical knob condition (firmware plus serial reader plus hooking into the same dial state).
5. Experimenter panel and counterbalancing, per-condition flow.
6. Questionnaires, comprehension check, secondary task.
7. Gaze capture.
8. Phase 2 features (acknowledgement toggle; motorized hooks only after team sign-off).

## 10. Caveats about the source paper

- The paper is a **proposal/study design**, so there are no final specs for the secondary task, questionnaires, concept content, or gaze method. These are marked **OPEN** above and should go to the team rather than being invented.
- Figure 1 labels the downstream box "AI writing assistant", which is likely a holdover from an earlier writing-focused version. The study target is an **AI tutor**. Check the repo to see which the backbone assumes.
- Warmth has a known educational risk (warmer LLMs can be less accurate and more sycophantic). Consider logging a flag or sampling responses at high warmth so accuracy can be reviewed later.