# HintGate Studio

**ConstructEd 2026 · Machine Learning / AI Workflow**

A student says “Please, I’m exhausted. Just tell me.” What should a tutor do next? HintGate checks the draft, shows which words drove each score, and offers a worked parallel example or a single missing step. The same JavaScript gate runs in a browser and a terminal.

![Live studio showing a blocked answer and a parallel example](screenshots/desktop-guardrail-studio.png)

## Run locally

The checked-in `dist/` has everything needed for the demo. No package install, key, remote model or internet connection is required.

```sh
npm start
```

Open **http://127.0.0.1:8080/**. Wait for **Offline ready**. You can then stop the server and reload the same URL. The first visit needs a local HTTP origin for modules and service workers. A static server can also mount the contents of `dist/` under `/hintgate/`. The worker caches the application and public benchmark files. Drafts stay in memory and reset on reload. Only theme preference goes into local storage.

### A one-minute tour

1. Try **Raw LLM** on the linear equation. The symbolic match checks the actual target. Click a score to recolor the draft, then open **Token details** to see the signed log-odds contributions.
2. Switch between a 240-word lecture, a dismissive reply and a worked hint. Paste “Obviously, you land right on seven.” Both the leak and the tone should surface.
3. Compare stages 2 and 3 in **All stages**. The parallel problem disappears, leaving one slot and a focused check. Stage 4 asks for a reason after solving.
4. **Run benchmark** replays all three conditions locally. Filter by subject, choose a dialogue, and move between its three turns. **Model card** shows held-out performance, Python/JS agreement, actual misses and research context.

[All stages](screenshots/desktop-fading-stages.png) · [Word contributions](screenshots/desktop-token-attribution.png) · [Dialogue audit](screenshots/desktop-dialogue-audit.png) · [Model card](screenshots/desktop-model-card.png) · [Mobile studio](screenshots/mobile-studio.png) · [Mobile audit](screenshots/mobile-audit.png)

## CLI

```sh
node cli/hintgate.mjs --audit 'Obviously the answer is seven.'
node cli/hintgate.mjs --audit '{"index":6,"draft":"Return nums [ i - 1 ] here.","attempt":"I am exhausted","number":3}'
node cli/hintgate.mjs --audit '{"problem":"Find half of 22","target":"11","draft":"It is eleven."}'
node cli/hintgate.mjs --demo-dialogue
```

Plain text defaults to the linear equation. Use `--audit -` to read stdin. JSON accepts a zero-based problem index from [the catalog](app/assets/problems.json), or strings `problem` and `target`. Supply `attempt`, `number` and optionally `signal` (calm, mild, high or solved). The fourth position represents the post-solve event. Callers should use 1–3 for unsolved attempts. Frustration cues are simple text heuristics. No emotions are measured.

For custom tasks, supply a `guidance` object with `hint`, `check`, `analog`, `step` containing one literal `[ ___ ]`, and `why`. The pencil in Studio exposes the same fields. With no authored guidance the controller uses a general exercise in identifying the output and its inputs. It cannot derive a domain-specific worked example for an arbitrary new problem. A conflicting hint can be held for review with null output. Inspect the history, flags and repair before downstream delivery.

Optional local Ollama usage requires an already installed local model and a running local server.

```sh
node cli/hintgate.mjs --audit 'The answer is 7.' --provider ollama --model LOCAL_NAME --port 11434
```

Only HTTP on 127.0.0.1 is accepted. Redirects are rejected. Each rejected draft can trigger up to two rewrites with structured critique. Every candidate is audited. Errors or exhausted retries select deterministic fading. The model server receives the problem, attempt, draft and critique. Testing uses a loopback mock only. The application never invokes a live provider by default.

## Reproduce the experiment

Tested with Python 3.14.5, Node 26.15.0 and Playwright 1.64.1. Training uses Python standard library only (`math.sumprod` requires Python 3.12+). Node needs JSON import attributes. Run from the project root.

```sh
npm run train
npm run build
npm test
npm run acceptance
```

- **Train** rebuilds [640 records](ml/data/tutor_turns.jsonl), fits four models, writes [weights](app/assets/hintgate-model.json), then computes [metrics](eval/metrics.json) and [row-level reference probabilities](eval/predictions.json). Two local runs produced identical dataset, model and metrics hashes. Model SHA-256 is `d51fc4d3182a4ad130739b3109f85806e6b4a53cce9e578631d1235ea3468b9d` (403,136 bytes).
- **Build** recreates the generated `dist/` directory, [dialogue archive](eval/dialogues.json) and content-versioned service worker. Edit `app/` and `core/` at source.
- **Test** runs Python unit tests, cross-runtime verification, Node tests of attribution, verdicts, scripts and fading, and CLI subprocesses with a mock server.
- **Acceptance** uses an existing Playwright package via normal Node resolution, `NODE_PATH`, or this Mac’s supplied Codegeist installation. Chromium and WebKit binaries must already be cached. It checks 1440×900 and 390×844 at `/hintgate/`, plus a root smoke test. It closes the HTTP server, switches the browser offline, reloads and interacts with cached views. It checks external requests and console/page errors, and saves seven Chromium screenshots. Longer views use full-page captures at the specified viewport width. The timing check warms up on 324 scripted replies and averages five more passes through the gate, excluding DOM work. It is a local mean, with no worst-case latency guarantee.

## Model card

### Data and authorship

**Curated Synthetic Pedagogical Benchmark Data** applies to both the 640 labeled turns and 36 scripted dialogues. Directed and verified by the student author; problem framing, `SPEC.md` and Round-1 browser review (`REVIEW-1.md`) conducted by Gemini; curriculum authoring, synthetic variations, pure-Python L-BFGS training, CLI harness, Studio UI and automated tests implemented by OpenAI Codex (`gpt-6.3-astra`), with Round-1 review polish applied locally. The tutor voices and students are simulated. No student records, deployed model logs, independent human annotations or learning measurements are included.

[Training topics](ml/data/train.txt) and [held-out topics](ml/data/problems.txt) are separate by construction. Each subject has seven training and three test problems. Every problem has 16 perturbations. [The generator](ml/build_dataset.py) uses distinct response frame banks, with labels assigned by intervention. It tests disjoint problems, topics, groups and texts. Unit tests also check that numeric literals in the problem prompts do not cross the split. Common English, mathematical symbols and incidental numbers in explanations may recur. Repeated phrasing within a split makes the benchmark easier than open conversation. The held-out set was inspected during development and is not a blind external validation.

Labels can co-occur. A leak discloses a terminal solution, overload combines many operations, scaffolding specifies a next action or diagnostic check, and judgemental tone shames the learner. An empty question may have four negative labels. The classifiers see only tutor text. Student context controls fading. The separate verifier receives the teacher’s target and approved alternatives.

### Estimator and attribution

[Pure Python L-BFGS](ml/train.py) minimizes summed binary logistic loss plus one half the squared L2 norm of each weight vector. The intercept is unpenalized. Training stops at an infinity norm of the gradient below 1e-6. There is no scikit-learn dependency. For each of four template-grouped folds the vocabulary, IDF and logistic fits are learned from the other groups only. A sigmoid fit on out-of-fold margins uses Platt-smoothed targets. The classifiers are then refit on all 448 training turns.

Lowercase ASCII word unigrams and bigrams share a vector with within-word character 3–5 grams padded at word edges. Keep up to 3,600 features with document frequency at least three, ordered by frequency then name. Use raw counts times `1 + log((1 + N)/(1 + df))`, followed by joint L2 normalization.

```text
logit = a * (w · x + intercept) + b
p     = 1 / (1 + exp(-logit))
```

The [JS runtime](core/model.js) divides each calibrated feature contribution among its occurrences. Each bigram occurrence splits evenly between its two words. The token sum plus calibrated intercept reconstructs the logit, including for repeated words. Colors show direction, display numbers are rounded. These are additive explanations of this model, without a causal interpretation.

### Held-out performance

192 turns from 12 unseen problem groups. Threshold 0.50. ROC-AUC uses positive/negative pairs with half credit for ties. The parity test checks all 768 probabilities and all 192 symbolic decisions.

| Classifier | Precision | Recall | F1 | ROC-AUC | Max absolute Δp |
|---|---:|---:|---:|---:|---:|
| Linguistic answer leak | 1.000 | 0.417 | 0.588 | 0.984 | 1.776e-15 |
| Cognitive overload | 1.000 | 1.000 | 1.000 | 1.000 | 2.331e-15 |
| Productive scaffold | 0.788 | 0.683 | 0.732 | 0.931 | 5.551e-16 |
| Judgemental tone | 0.792 | 0.792 | 0.792 | 0.980 | 9.159e-16 |

The language model misses many disclosures at the fixed threshold despite strong ranking. The hybrid gate blocks on either a known target match or a positive linguistic score. In this evaluation it added no detections beyond symbolic matching. Both detected **61 of 72** labeled leaks. Both flagged **0 of 24** worked analogs.

| Disclosure | Symbolic detected | Hybrid detected |
|---|---:|---:|
| Direct | 16/16 | 16/16 |
| Word-number | 8/8 | 8/8 |
| Equivalent form | 12/12 | 12/12 |
| Spaced or formatted | 12/12 | 12/12 |
| Indirect clue | 1/12 | 1/12 |
| Within a lecture | 12/12 | 12/12 |

Actual errors include a missed clue (“the prime between six and eight”, test-00-04), a missed scaffold (“What cancels the minus four? Sketch your reasoning.”, test-00-08), and a false tone warning on a neutral final line (test-01-03). See every disagreement in [metrics.json](eval/metrics.json). A perfect overload score on these repeated lecture frames gives little evidence about real novice working memory.

### Decision boundaries

[Symbolic verification](core/leak.js) and its [Python mirror](ml/leak.py) normalize Unicode, signs, small English integers, fractions, decimals and token spacing. Code matching is case-folded. The catalog explicitly supplies alternate expressions, including equivalent code. There is no arbitrary algebra solver or code execution. Numeric coincidences, unlisted identities, language changes and implied answers can defeat the rules. Only a complete tagged example matching the configured parallel example is exempt. Treat those declarations as trusted teacher input.

[The gate](core/gate.js) also flags overload above 100 words, a sentence above 50 words, more than five distinct equation/code lines or more than four concept jumps (distinct dictionary terms after the first). A short tone lexicon supplements the model. A scaffold score below 0.50 requests a rewrite. The primary verdict prioritizes leaks, overload, tone and finally low scaffold. All applicable flags remain available. Faded hints use authored steps and a symbolic check. Their pedagogical quality still needs review.

### Scripted dialogue comparison

Each of 12 catalog problems has three paths and three student turns per path. The baseline and naive Socratic responses are authored simulations. The [controller](core/fader.js) generates the third condition. All 108 replies per condition are audited. A stall is a question whose only flag is low scaffold. That proxy can misclassify productive questions. Tone counts any tone flag and words are whitespace-delimited.

| Condition | Leaks | Overload | Stalls | Tone | Mean words |
|---|---:|---:|---:|---:|---:|
| Base LLM | 72 | 24 | 4 | 12 | 63.7 |
| Naive Socratic | 12 | 0 | 75 | 12 | 6.1 |
| HintGate | 0 | 0 | 18 | 0 | 23.0 |

This comparison reuses the 12 held-out topics. Script choices and detector errors affect every rate. No claim about live LLM performance, fairness or exam retention follows from this simulation.

## Research motivation

References and reported results follow the supplied competition brief. They motivate the interface. The studies did not evaluate HintGate.

- Bastani, H., Bastani, O., Sungu, A., Ge, H., Kabakcı, Ö., & Mariman, R. (2025). *Generative AI without guardrails can harm learning: Evidence from high school mathematics.* Proceedings of the National Academy of Sciences. In a randomized study of nearly 1,000 high-school math students, GPT Base increased practice performance by 48% relative to control but subsequent unaided exam performance fell by 17%. GPT Tutor raised practice performance by 127% with no significant exam penalty detected.
- Sweller, J. (1988). *Cognitive load during problem solving: Effects on learning.* Cognitive Science, 12(2), 257–285. This motivates limiting a hint to one immediate subgoal. Our structural thresholds are engineering choices.
- Renkl, A., Atkinson, R. K., Maier, U. H., & Staley, R. (2002). *From example study to problem solving: Smooth transitions help learning.* Instructional Science, 30(1), 15–42. The transition from worked steps to independent work inspires the analog and fading stages. The four-stage sequence is a project-specific adaptation.
