# Papers

| File | What it is |
| --- | --- |
| [`dialtone-pilot-paper.pdf`](dialtone-pilot-paper.pdf) | Final pilot paper: *DialTone: Do Physical Controls Change Students' Sense of Agency over AI Tutors?* (Isabelle Kwan, Yadav Singh, SFU, 2026) |
| [`dialtone-proposal.pdf`](dialtone-proposal.pdf) | Original project proposal |

## The pilot paper in brief

**Problem.** When students learn with an AI tutor and get frustrated, their only way to change how it behaves is to type a request like "explain it simpler". That is slow, hard to put into words, and gives no continuous control.

**Why it isn't just another knobs-vs-sliders study.** Physical controls are already known to be faster and more accurate than on-screen ones in ordinary software. The paper argues an AI tutor is different in four ways that could change the value of physical control:

1. Students use it while frustrated and emotionally invested.
2. It is anthropomorphic, so adjusting it may feel like adjusting a partner rather than a tool.
3. Its output is unpredictable, and making it warmer can make it less accurate and more agreeable.
4. Its behaviour has cognitive facets (language complexity) and relational ones (tone, warmth).

**Study design.** A within-subjects study with 12 students learning a hard concept from an LLM tutor. Three dials control the tutor: language complexity (layman to technical), tone (strict to relaxed) and warmth (distant to empathetic). The same three dials are offered three ways:

- a physical three-knob box,
- three matching on-screen sliders,
- typed prompts only.

Function and response latency are matched, so only the input modality differs.

**Measures.** Perceived control per dial (primary), frustration, comprehension, secondary-task performance and webcam gaze. A second, exploratory phase varies whether the tutor acknowledges adjustments.

**What would count as new knowledge.** If the knob's advantage is larger for the relational dials (tone, warmth) than for complexity, or changes when the tutor acknowledges the adjustment, that is specific to human-AI interaction. A null or reversed result is also useful, because it shows where tangible hardware isn't worth its cost for AI tutors.

**Contributions.**

1. DialTone, an open prototype binding a knob box, sliders and a prompt interface to the same tutor parameters.
2. Evidence on whether physical form raises students' sense of control beyond sliders and prompting, and whether that differs between cognitive and relational dials.
3. Exploratory evidence on tutor acknowledgement and AI-initiated (motorized) adjustments.
4. Design implications for when tangible controls are worth adding to educational AI.

## Related repo folders

- `app/`: the prototype (React/Vite front end and server)
- `hardware/firmware/`: knob box firmware
- `hardware/enclosure/`: PLI enclosure prototypes (STL)
- `docs/design/v1/`: enclosure and tutor architecture diagrams
