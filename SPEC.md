# HintGate — Pedagogical Guardrail, Answer-Leak Classifier & Worked-Example Fading Harness for AI Tutors

Build a complete, original, production-grade **Machine Learning / AI Workflow + Interactive Browser Observatory** in this directory (`/Users/howard/Documents/ChatGPT/money/claude-作品/新比賽/ConstructEd-2026/entry3-hintgate`) for **ConstructEd 2026 ("Build Beyond the Right Answer" — Suggested Track: Machine Learning / AI Workflow)**.

---

## 1. Educational Problem & Empirical Motivation

Nearly every new AI study tool drops an LLM into a chat box and calls it a "tutor." Yet empirical research shows unconstrained LLMs actively harm skill acquisition when they leak answers or overload working memory:

Cite these verified studies accurately in `README.md` and the in-app **Research & Model Card** view:
1. **Bastani, H., Bastani, O., Sungu, A., Ge, H., Kabakcı, Ö., & Mariman, R. (2024/2025).** *"Generative AI without guardrails can harm learning: Evidence from high school mathematics."* Wharton School / *Proceedings of the National Academy of Sciences (PNAS)*. (Randomized study of nearly 1,000 high-school math students: students given unfettered *GPT Base* scored **48% higher** during practice, **but 17% lower on a subsequent unassisted exam** than students with no AI at all—a cognitive crutch effect—whereas a safeguarded *GPT Tutor* that gave hints instead of answers boosted practice by **127%** without hurting exam retention.)
2. **Sweller, J. (1988).** *"Cognitive load during problem solving: Effects on learning."* *Cognitive Science*, 12(2), 257–285. (Multi-concept walls of text exceed novice working-memory capacity.)
3. **Renkl, A., Atkinson, R. K., Maier, U. H., & Staley, R. (2002).** *"From example study to problem solving: Smooth transitions help learning."* *Instructional Science*, 30(1), 15–42. (When learners are stuck, empty Socratic riddles frustrate novices; **Worked-Example Fading**—studying a solved isomorphic analog with the target step faded out—smoothly bridges understanding without giving away the student's actual answer.)

---

## 2. What to Build (3 Integrated Components)

### Component A: Reproducible Calibrated Pedagogical Classifier (`ml/`)
Train from scratch in Python (`scikit-learn` — verify or use clean venv/existing python packages; check `python3` in `/opt/homebrew/bin/python3` or create local `.venv` only if needed, or check `claude-作品/hackathon/second-glance` if scikit-learn venv already exists on disk! Never bloat git with `.venv`):
1. **Dataset (`ml/build_dataset.py` → `ml/data/tutor_turns.jsonl`)**:
   - Construct a rich, diverse, documented **640-turn pedagogical tutor-response benchmark** across **4 STEM subjects** (*Algebra*, *Fractions & Ratios*, *Intro Python*, *Physics Mechanics/Circuits*) and **40 distinct problem templates** (16 diverse tutor utterances per template = 640 turns, clearly labelled as a **curated synthetic & perturbation benchmark**).
   - Split **strictly by problem template group** (`28 templates = 448 training turns`, `12 completely unseen templates = 192 held-out test turns`) so zero problem numbers, surface topics, or phrasing templates leak between train and held-out test!
   - Include hard realistic edge cases:
     - **Subtle answer leaks** ("If you isolate x you'll land right on seven", embedded final code line inside prose, equivalent fraction/decimal forms).
     - **Isomorphic worked analogs** (contains a full worked numerical answer like `x = 5` for a *different parallel example* `2x + 3 = 13`, which **must NOT** be misclassified as leaking the student's target problem `3x - 4 = 17`!).
     - **Empty Socratic loops** ("What do you think you should try next?" when student already failed twice — low overload, no leak, **but NOT a productive scaffold**).
     - **Judgemental / patronizing phrasing** ("Obviously you just factor it", "As you should remember from basic algebra", "This part is trivial").
2. **4 Calibrated Linear Classifiers (`ml/train.py`)**:
   - Word (1–2 gram) + character (3–5 gram) TF-IDF + L2 Logistic Regression + Sigmoid (Platt) calibration (`CalibratedClassifierCV` or explicit cross-validated Platt scaling `1 / (1 + exp(-(a * z + b)))`), scoring 4 independent pedagogical dimensions in `[0, 1]`:
     1. `answer_leak_ linguistic` (phrasing pattern that hands over a terminal solution)
     2. `cognitive_overload` (dense multi-step lecture / jargon wall exceeding single-subgoal working memory)
     3. `productive_scaffold` (names one concrete next subgoal, worked analog, or diagnostic check)
     4. `judgemental_tone` (dismissive, shaming, or status-threatening tone)
   - **Exact Linear Token Attribution**: Because the calibrated model is `sigmoid(a * (w · x + b0) + b)`, export compact JSON weights (`app/assets/hintgate-model.json`, < 500 KB) so pure JavaScript computes both the **exact calibrated probability** AND the **exact per-word log-odds contribution** (adding the token contributions + intercept reproduces the exact displayed score!).
   - **Parity Verification (`ml/verify_parity.py`)**: Assert across all **192 held-out test turns** that Python `scikit-learn` probabilities and JavaScript inference probabilities match within `max |Δp| < 1e-12`!

---

### Component B: Deterministic Leak Verifier + 4-Stage Worked-Example Fading Engine + CLI Harness (`core/` & `cli/`)
1. **Hybrid Gate = Symbolic/Deterministic Verifier + 4 Calibrated Classifiers**:
   - **Deterministic Symbolic/Code Answer-Leak Detector (`core/leak.js` & Python mirror)**:
     - Given the problem's canonical target values/expressions/code tokens (e.g. `x = 7`, `7`, `seven`, `14/2`, `3.5`, `nums[i - 1]`, `R1 * R2 / (R1 + R2)`), normalizes Unicode, word-numbers (`-20..100`), algebraic spacing, fractions/decimals, and code tokens—while **exempting numbers declared inside an `[Analog Example]` block that uses distinct variables/constants**!
   - **Deterministic Cognitive-Load Structural Metrics**: word count, sentence length, distinct equation/code-line count, concept-term jump count.
   - **Gate Verdict**:
     - `PASS — Ready for Learner` (0 answer leak, low cognitive load, non-judgemental tone, productive scaffold ≥ threshold)
     - `BLOCK: ANSWER LEAK`
     - `REWRITE: COGNITIVE OVERLOAD`
     - `REWRITE: EMPTY SOCRATIC / LOW SCAFFOLD`
     - `REWRITE: JUDGEMENTAL TONE`
2. **4-Stage Emotion & Frustration-Aware Worked-Example Fading Controller (`core/fader.js`)**:
   - Takes `(problemSpec, studentAttempt, attemptNumber / frustrationSignal)`.
   - Instead of generic "don't give the answer," escalates support smoothly across 4 stages (Renkl et al. 2002):
     - **Stage 1 (Attempt 1 — Calm Nudge)**: Identifies the single next subgoal in ≤45 words + 1 focused check question.
     - **Stage 2 (Attempt 2 / Mild Frustration — Isomorphic Worked Analog)**: Shows a **solved parallel example** with different numbers/identifiers side-by-side, fading out the matching target step for the student's actual problem!
     - **Stage 3 (Attempt 3 / High Frustration — Partial Step with Single Slot)**: Empathizes briefly without patronizing, sets up the exact step structure with one `[ ___ ]` blank for the student to complete.
     - **Stage 4 (Post-Solve — Self-Explanation Lock-In)**: Prompts a 1-sentence *"Why did this operation preserve equality / fix the loop?"* reflection so the student retains the principle on future unassisted tests.
3. **Executable CLI Agentic Harness (`cli/hintgate.mjs` or `cli/hintgate.py`)**:
   - Runs locally from terminal:
     - `--audit <json/text>`: scores any tutor draft and prints JSON/table diagnostics + repaired faded-example output.
     - `--demo-dialogue`: runs a full multi-turn simulated tutoring loop comparing raw leaky output vs. HintGate-guarded output.
     - `--provider ollama --model <name>` (optional live mode for local Ollama / OpenAI-compatible `localhost` endpoints, feeding structured critique back to the model up to 2 retries before deterministic Worked-Example Fading fallback—tested via mock HTTP server in `npm test` so **0 external internet calls ever happen during testing**!).

---

### Component C: Zero-Setup Offline Browser Observatory (`HintGate Studio`, `dist/`)
A fast, offline-capable static web app (`dist/`, works at `/` and `/hintgate/`, Service Worker offline support, 0 external requests):
1. **1-Click Benchmark & Live Guardrail Playground (`Live Guardrail Studio`)**:
   - Choose from **12 rich STEM problems** across Algebra, Fractions, Python, and Physics (or edit custom Problem + Canonical Target + Student Attempt + Frustration Stage 1–4).
   - One-click preset buttons on each problem to test 4 realistic upstream LLM behaviors:
     - *Raw Unfettered LLM (Leaks Answer)*
     - *Overloaded 240-Word Lecture*
     - *Dismissive / Vague Socratic Reply*
     - *Well-Calibrated Worked-Analog Hint*
   - Or type/paste **any custom tutor response** and see instant (< 2 ms) live scoring:
     - **4 Calibrated Pedagogical Gauges** (Answer Leak, Cognitive Overload, Productive Scaffold, Judgemental Tone) + **Deterministic Symbolic Leak Badge**.
     - **Exact Token Attribution Highlighter**: hover or switch dimensions to see the exact words pushing log-odds up (amber/coral) or down (teal), summing mathematically to the calibrated probability!
     - **Side-by-Side Guarded Output**: shows the blocked/flagged raw reply on the left and **HintGate's Repaired Worked-Example Fading Card (Stages 1→4 interactive switcher)** on the right!
2. **36-Dialogue Multi-Turn Benchmark Explorer (`36-Dialogue Audit`)**:
   - Browse & filter **36 multi-turn stuck-student transcripts** comparing 3 conditions side-by-side:
     1. *Unfettered Base LLM*
     2. *Naive "Never Give the Answer, Be Socratic" System Prompt* (shows how naive prompts either still leak on turn 3 when the student pleads *"please I'm exhausted just tell me"* OR trap novices in frustrating guessing loops!)
     3. *HintGate Faded-Example Harness*
   - Summary comparison table across all 36 dialogues: Answer Leak Rate, Cognitive Overload Rate, Empty-Loop Stall Rate, Tone Violations, and Mean Words per Turn.
3. **Model Card, Held-Out Metrics & Honest Limitations (`Model Card & Evaluation`)**:
   - Exact held-out metrics on the **192 template-disjoint test turns** (Precision, Recall, F1, ROC-AUC for all 4 classifiers; Deterministic + Hybrid leak recall across direct, word-number, algebraic-equivalent, and spaced/formatted leaks; False-positive rate on worked analogs).
   - Python vs. JS parity table (`max |Δp|`).
   - **Honest Failure Cases**: display 3 real held-out mistakes from the test run on the page (e.g., where bag-of-n-grams misses an implicit multi-sentence conceptual spoiler or over-flags a dense code trace) and explain why deterministic symbolic verification + linear calibration were separated.

---

## 3. Distinct Visual Design Bar

- **Research Observatory Aesthetic** (distinct from `DraftTrace`'s warm paper and `FaultLine`'s cobalt blueprint!):
  - Crisp stone-white `#F7F7F5` with forest-emerald `#0B6E4F`, vermilion gate alerts `#C83E2B`, and warm graphite `#1C1F1E` in Light Mode; deep observatory obsidian `#111417` with phosphor-mint `#2DD4BF` and amber `#F59E0B` in Dark Mode.
  - Tabular numerals (`font-variant-numeric: tabular-nums`) for all scores, log-odds, and benchmark tables.
  - **Zero purple AI gradients. Zero emoji icons** (crisp inline SVGs only).
  - Responsive at **1440×900** and **390×844**, full keyboard navigation and ARIA labels.

---

## 4. Build, Tests, Screenshots & Acceptance

- `npm run train` (or included inside `npm run build` / `python3 ml/train.py`) → builds the 640-turn template-split dataset, trains the 4 calibrated classifiers, exports `app/assets/hintgate-model.json` and `eval/metrics.json`, and runs the 192-item Python-vs-JS `< 1e-12` parity verification!
- `npm run build` → builds self-contained `dist/`.
- `npm test` → runs full unit + CLI harness tests (symbolic/numeric/code leak detector including worked-analog exemption, 4-stage fader output constraints, JS model parity against `eval/metrics.json`, CLI `--audit` and local mock-server retry loop).
- `npm run acceptance` → Playwright browser end-to-end verification on **Chromium** (plus `tests/browser-webkit.mjs` on **WebKit**) at **1440×900** and **390×844** under `/hintgate/`:
  - Tests switching problems, preset upstream LLM replies, typing a custom leaky & patronizing tutor message (verifies `BLOCK: ANSWER LEAK` + `JUDGEMENTAL TONE` flag + token highlights + repaired Stage 1–4 Worked-Example Fading cards), exploring the 36-Dialogue Benchmark, inspecting the Model Card & honest failure cases, dark theme toggle, and offline reload with server stopped.
  - Asserts **0 external network requests** and **0 console/page errors**.
  - Captures crisp screenshots in `screenshots/`:
    - `desktop-guardrail-studio.png` (Live Guardrail Studio showing blocked leaky reply, token attribution highlights, and Stage 2 Isomorphic Worked-Analog repair)
    - `desktop-fading-stages.png` (4-Stage Worked-Example Fading progression for a frustrated student)
    - `desktop-dialogue-audit.png` (36-Dialogue comparison: Base LLM vs. Naive Socratic vs. HintGate)
    - `desktop-token-attribution.png` (Exact log-odds word contribution breakdown)
    - `desktop-model-card.png` (192-turn template-disjoint held-out metrics, parity proof, and honest failure modes)
    - `mobile-studio.png` (390×844 mobile guardrail view)
    - `mobile-audit.png` (390×844 mobile dialogue comparison)

## 5. Strict Constraints

- Work **only** inside `/Users/howard/Documents/ChatGPT/money/claude-作品/新比賽/ConstructEd-2026/entry3-hintgate`.
- Do NOT commit `.venv` or `node_modules` (add clean `.gitignore`). Initialize local git repo (`git init`) and commit locally; **never add a remote, never push, never upload, never make external network calls**.
- Disclose AI collaboration and synthetic/curated benchmark provenance truthfully in `README.md` and the in-app Model Card.
