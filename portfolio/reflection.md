# 6. Reflection

Personal reflection on building and deploying the **HR Attrition Insight Generator (AI-06)**. *(Edit any statement below if it differs from your own experience.)*

## What I Learned
Clear context, exact schemas, and strict constraints dramatically improve AI outputs — and every AI-generated number or line of code must be verified before it is trusted. Combining deterministic analytics (`pandas` and `scikit-learn`) with guarded LLM prompts produces far more reliable results than asking an LLM to do raw math.

## AI Tools I Used
- **ChatGPT:** explanations, debugging ideas, and initial drafting.
- **Gemini:** research, summarising, and documentation structuring.
- **Claude:** code review, refactoring, and long-document checks.
- **Groq API (inside the app):** generating executive leadership briefings, top 3 risk factors, and 3 retention actions strictly from aggregated summary tables.

## Challenges I Faced
- **Vague prompts** producing generic or textbook answers until rewritten with word limits, target audiences, and exact schemas.
- **Confident but wrong numbers**, solved by building `analysis.unsupported_figures()` to cross-check every number quoted by the AI against `pandas` tables.
- **Privacy protection**, solved by ensuring `build_payload()` strips `emp_id` and raw employee rows so only aggregate summaries ever leave the backend.
- **Deployment port mismatch**, where Railway injected `PORT=8080` while the domain targeted `8000` (returning HTTP `502` until updated to `8080`).

## Productivity Impact
AI helped me produce first drafts, email/slide outlines, summaries, and debugging hypotheses much faster — leaving more time to test edge cases, inspect real outputs, verify calculations, and understand how the full stack works together.

## Future Goals
- Study machine-learning model evaluation, calibration, and fairness auditing across protected groups.
- Persist SQLite or PostgreSQL storage on a managed cloud database volume for production durability.
- Gather feedback from real HR practitioners and expand dataset schema mapping for common HRIS exports.
