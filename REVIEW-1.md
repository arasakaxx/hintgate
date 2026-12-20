# Review Round 1 — `HintGate`

I independently re-ran `npm test` (5 Python unit tests, 768-probability Python/JS parity verification with `max |Δp| = 2.33e-15`, and 9 Node/CLI tests) and `npm run acceptance` across **Chromium** and **WebKit** at `1440×900` and `390×844` (offline reload pass, 0 external requests, 0 console errors), and inspected all 7 screenshots.

The pure-Python L-BFGS + grouped-fold Platt calibration pipeline, additive word attribution modal, 36-dialogue comparison, and candid Held-Out Mistakes card are standout engineering. Fix the four UX and pedagogy details below:

## 1. Token highlight polarity on `Productive scaffold` (`app/studio.js` lines 66, 137–154)
For `Answer leak`, `Cognitive overload`, and `Judgemental tone`, raising the score is a warning (`var(--coral)`) and lowering it is desirable (`var(--teal)`). When a judge clicks the third gauge — **`Productive scaffold`** (`dimension === 2`, which is a positive pedagogical quality) — words that *raise* scaffolding quality currently turn warning-coral! Invert the highlight color mapping when `dimension === 2` (`n >= 0 -> var(--teal)`, `n < 0 -> var(--coral)`) and update the legend text dynamically (`Supports scaffold / Reduces scaffold` when `dimension === 2`, `Raises risk / Lowers risk` otherwise; keep the same polarity in the `Token attribution` modal bars).

## 2. Secondary violation flag chips (`app/studio.js` line 133 & `app/style.css`)
In `desktop-guardrail-studio.png`, secondary flags (`EMPTY SOCRATIC / LOW SCAFFOLD`) render as plain unstyled uppercase text sitting directly above the gauges. Render secondary flags inside a subtle chip row (`Also flagged: Low scaffold`) with proper spacing and pill styling.

## 3. Interactive fill-in-the-blank step check in Stages 2 & 3 (`app/studio.js` & `core/fader.js`)
In the right-hand **Guarded response** card, Stages 2 and 3 display `3x = 17 + [ ___ ]` as a static placeholder. Make `[ ___ ]` an actual interactive inline `<input>` with a small `Check` button (or Enter key): when a judge or learner types the missing slot value (matching the problem's expected step value, or any non-empty attempt with gentle guidance), celebrate calmly without judgement and offer a 1-click jump to **Stage 4 · Self-explanation**!

## 4. Authorship & Review Attribution (`README.md` & `app/studio.js`)
Explicitly credit both OpenAI Codex (`gpt-6.3-astra`, high reasoning) for dataset generation, pure-Python L-BFGS training, CLI harness, and Studio UI, and the supervising agent (Gemini) for specification and Round-1 browser review (`REVIEW-1.md`), directed by the student author.
