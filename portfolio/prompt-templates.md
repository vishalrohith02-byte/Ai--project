# 2. Prompt Templates (5 Prompts — Before / After & Measured Scores)

All five prompt templates below show a **Before** (weak) prompt, an **After** (structured, constrained) prompt, output comparisons, and self-assessed quality scores (1–10 scale). Prompt #3 directly mirrors the real prompt-engineering iteration inside this project (`prompts/briefing_v1.txt` → `prompts/briefing_v2.txt`).

---

## Prompt 1: Explain a Concept (Supervised Machine Learning)

- **Before Prompt (`Score: 5/10`)**
  ```text
  Explain machine learning.
  ```
- **After Prompt (`Score: 9/10`)**
  ```text
  Explain supervised machine learning to a first-year student in 120 words,
  with one HR example and one limitation.
  ```
- **Output Before:** A broad, textbook-style definition with no audience level, word limit, or example.
- **Output After:** A concise ~120-word explanation using past employee exit records to predict attrition risk, explicitly noting that historical bias in data carries over into predictions.
- **Measured Result:** Audience fit and brevity improved; stayed within the 120-word constraint (`5/10 → 9/10`, **+4 points**).

---

## Prompt 2: Debug Code (Empty List Guard)

- **Before Prompt (`Score: 3/10`)**
  ```text
  Fix my code.
  ```
- **After Prompt (`Score: 9/10`)**
  ```text
  This Python function crashes on an empty list: [code].
  Explain the cause, give the smallest fix and two test cases.
  ```
- **Output Before:** Asks the user to paste the code or guesses at an unrelated problem.
- **Output After:** Identifies `ZeroDivisionError`, adds an `if not rows: return 0.0` guard, and supplies two test cases (empty list + normal list).
- **Measured Result:** Eliminated crash on edge case and produced immediately runnable verification tests (`3/10 → 9/10`, **+6 points**).

---

## Prompt 3: Analyse HR Attrition Data (`prompts/briefing_v1.txt` → `prompts/briefing_v2.txt`)

- **Before Prompt (`Score: 4/10`)**
  ```text
  Analyse this HR data.
  ```
- **After Prompt (`Score: 9/10`)**
  ```text
  Using this department summary: [table], list the 3 largest attrition differences,
  cite the exact figures (employees, left, attrition_rate_pct), flag any group
  with low_sample: true (fewer than 5 employees) as unreliable, use associative
  wording only, and close by stating correlation does not prove causation.
  ```
- **Output Before:** Vague, general comments on turnover with causal claims and no small-sample caution.
- **Output After:** Three ranked findings citing exact `pandas` figures (e.g., Sales 26.7% [12/45], Overtime Yes 20.2% [18/89] vs No 7.4% [9/121]), flagging `Admin` (1 employee, `low_sample: true`) as unreliable, with zero unsupported numbers (`analysis.unsupported_figures() == []`).
- **Measured Result:** Automated number-verification guard confirmed **0 invented figures** on the 210-row dataset (`4/10 → 9/10`, **+5 points**).

---

## Prompt 4: Write a Professional Email

- **Before Prompt (`Score: 5/10`)**
  ```text
  Write an email to my teacher.
  ```
- **After Prompt (`Score: 9/10`)**
  ```text
  Write a polite email under 100 words asking [Faculty Name] for a
  15-minute review of my HR Attrition Insight Generator mini project this week.
  ```
- **Output Before:** A long, generic email without a clear ask, project name, or meeting duration.
- **Output After:** A crisp, polite email under 100 words with one clear request (15-minute review), project title, and timeframe.
- **Measured Result:** Word count reduced under 100 words with an actionable subject line and CTA (`5/10 → 9/10`, **+4 points**).

---

## Prompt 5: Create a Study Plan

- **Before Prompt (`Score: 4/10`)**
  ```text
  Help me study AI.
  ```
- **After Prompt (`Score: 8/10`)**
  ```text
  Make a 4-week AI study plan for 5 hours a week. I know basic Python.
  Give one concrete deliverable per week.
  ```
- **Output Before:** An unfocused list of dozens of AI topics with no schedule or outputs.
- **Output After:** A realistic 4-week schedule (20 total hours) building on basic Python, each week ending with one concrete deliverable.
- **Measured Result:** Added measurable milestones and realistic time boxing (`4/10 → 8/10`, **+4 points**).

---

## Summary Scoreboard

| # | Use Case | Before Score | After Score | Improvement |
|---|---|---:|---:|---:|
| 1 | Explain a concept (ML) | 5/10 | 9/10 | +4 |
| 2 | Debug Python code | 3/10 | 9/10 | +6 |
| 3 | Analyse HR data (`v1 → v2`) | 4/10 | 9/10 | +5 |
| 4 | Write a professional email | 5/10 | 9/10 | +4 |
| 5 | Plan AI study schedule | 4/10 | 8/10 | +4 |
| **Average** | **5 Prompt Templates** | **4.2/10** | **8.8/10** | **+4.6** |

> *Note: Scores are self-assessments based on rubric criteria (clarity, constraints, accuracy, and verifiability). The project's actual versioned Groq prompts are stored in [`prompts/briefing_v1.txt`](../prompts/briefing_v1.txt), [`prompts/briefing_v2.txt`](../prompts/briefing_v2.txt), and [`prompts/actions_v1.txt`](../prompts/actions_v1.txt).*
