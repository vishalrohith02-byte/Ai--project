# AI-06: HR Attrition Insight Generator (HR Pulse AI)

> **Live Website (Railway — 200 OK):** https://hr-attrition-insight-generator-production.up.railway.app  
> **Health Check Endpoint:** https://hr-attrition-insight-generator-production.up.railway.app/api/health  
> **Interactive Portfolio Page:** [`portfolio.html`](portfolio.html)  
> **Demo Login:** `demo@hrpulse.ai` / `DemoPass123!` *(or click **Fill Demo Credentials**, or register your own account)*

Full-stack, AI-powered HR analytics web application that transforms employee CSV and Excel datasets into interactive workforce insights, satisfaction & overtime analysis, machine-learning risk scores, verified AI retention recommendations, and downloadable PDF/CSV/TXT executive reports.

> **Note:** GitHub stores the source code only — because this app runs a **Python FastAPI backend** (`pandas`, `scikit-learn`, `fpdf2`, SQLite), it cannot run on GitHub Pages. Use the live **Railway** link above (do **not** use an older Render URL).

---

## 1. Personal README

- **Name:** Vishalsankar *(GitHub: [`vishalrohith02-byte`](https://github.com/vishalrohith02-byte))*
- **Course:** *[Your Course — replace with your exact course/branch]*
- **College:** *[Your College — replace with your exact college name]*
- **Allotted Mini-Project:** **AI-06 — HR Attrition Insight Generator**

### Technical Skills Learned
- Python and `pandas` for CSV/Excel data validation, cleaning, aggregation, and statistical analysis
- Supervised machine learning (logistic regression with `scikit-learn`) for attrition risk scoring and feature drivers
- REST API backend development with **FastAPI**, **SQLite**, PBKDF2-SHA256 password hashing, and JWT authentication
- Modern responsive frontend development with **React**, **Vite**, **Tailwind CSS**, **Recharts**, and **Lucide Icons**
- Prompt engineering, JSON schema validation, hallucination/number verification guards, and responsible AI design
- Docker containerization, Git/GitHub workflows, and cloud deployment on **Railway**

### AI Tools Used
- **ChatGPT:** explanations, debugging ideas, and drafting
- **Gemini:** research, summarising, and documentation structure
- **Claude:** code review, refactoring, and long documents
- **Groq API:** live executive briefings, risk factors, retention actions, and HR Q&A inside the app

---

## 2. Prompt Templates (5 Prompts — Before / After & Scores)

Full details: [`portfolio/prompt-templates.md`](portfolio/prompt-templates.md) · Project Groq prompts: [`prompts/briefing_v1.txt`](prompts/briefing_v1.txt), [`prompts/briefing_v2.txt`](prompts/briefing_v2.txt), [`prompts/actions_v1.txt`](prompts/actions_v1.txt)

| # | Use Case | Before Prompt (Weak) | After Prompt (Structured & Constrained) | Measured Result | Score |
|---|---|---|---|---|---|
| 1 | **Explain a Concept** | *"Explain machine learning."* | *"Explain supervised machine learning to a first-year student in 120 words, with one HR example and one limitation."* | Concise ~120-word answer using exit records + data bias note | **5/10 → 9/10** |
| 2 | **Debug Code** | *"Fix my code."* | *"This Python function crashes on an empty list: [code]. Explain the cause, give the smallest fix and two test cases."* | Found `ZeroDivisionError`, added empty-list guard + 2 runnable tests | **3/10 → 9/10** |
| 3 | **Analyse HR Data** (`v1 → v2`) | *"Analyse this HR data."* | *"Using this department summary: [table], list the 3 largest attrition differences, cite exact figures, flag groups under 5 people, use associative wording, close with correlation ≠ cause."* | Exact `pandas` citations; `Admin` (1 emp) flagged `low_sample`; `unsupported_figures == []` | **4/10 → 9/10** |
| 4 | **Write an Email** | *"Write an email to my teacher."* | *"Write a polite email under 100 words asking [Faculty Name] for a 15-minute project review this week."* | Clear subject, single ask, under 100 words | **5/10 → 9/10** |
| 5 | **Plan Study** | *"Help me study AI."* | *"Make a 4-week AI study plan for 5 hours a week. I know basic Python. Give one deliverable per week."* | Realistic 20-hour schedule with 4 concrete deliverables | **4/10 → 8/10** |

*Average improvement: **4.2/10 → 8.8/10 (+4.6 points)** (self-assessed rubric scores).*

---

## 3. AI Coding (Bug Found & Fixed)

Full details: [`portfolio/ai-coding.md`](portfolio/ai-coding.md) · Runnable test script: [`portfolio/attrition_rate_example.py`](portfolio/attrition_rate_example.py)

**Before (buggy AI-generated code):**
```python
def attrition_rate(rows):
    left = 0
    for r in rows:
        if r["attrition"] == "Yes":
            left += 1
    return left / len(rows) * 100
```
- **Bug:** Calling `attrition_rate([])` (e.g., when a filter matches zero rows) raises **`ZeroDivisionError: division by zero`**.

**After (corrected code):**
```python
def attrition_rate(rows):
    if not rows:
        return 0.0
    left = 0
    for r in rows:
        if r["attrition"] == "Yes":
            left += 1
    return left / len(rows) * 100
```
- **Fix & Result:** Returns `0.0` instead of crashing (labeled `"no data"` in reports); verified on both `[]` and a 4-row sample (`50.0%`).

**Additional production bugs fixed in this repo:**
- **Railway HTTP 502:** Updated domain target port from `8000` to `8080` to match Railway's runtime `$PORT` → live `/api/health` returns **`200 OK`**.
- **SPA path-traversal guard (`server.py`):** Added `target.resolve().is_relative_to(dist_root)`.
- **Volume directory creation (`backend/database.py`):** Added `db_path.parent.mkdir(parents=True, exist_ok=True)`.
- **Offline AI Q&A (`analysis.py`):** Added `answer_statistical_question()` so Q&A works even without a `GROQ_API_KEY`.

---

## 4. Productivity Using AI

Full details: [`portfolio/productivity.md`](portfolio/productivity.md)

1. **Document Summarization:** Distilled an HR exit-review paragraph into 3 action-oriented bullets highlighting overtime, low satisfaction (0–2 years tenure), proposed interventions (workload reviews, mentoring, quarterly check-ins), and a single-department pilot.
2. **Professional Email:** Drafted a concise (<100-word) review request email to faculty linking directly to the live Railway app (`https://hr-attrition-insight-generator-production.up.railway.app`).
3. **Slide Deck Outline (7 Slides):** Title → Problem → Objectives → Architecture (React, FastAPI, SQLite, Groq) → Live Demo → Responsible AI (aggregate-only payloads, number checks) → Limits & Next Steps.

---

## 5. Individual AI Mini-Project — HR Attrition Insight Generator

- **Live Deployed URL (Railway):** https://hr-attrition-insight-generator-production.up.railway.app
- **Problem Statement:** HR teams hold employee CSV/Excel datasets but struggle to quickly identify where attrition concentrates, which factors coincide with departures, and what retention actions to prioritize.
- **Key Features:**
  - **Authentication & User Workspaces:** Register/login with PBKDF2-SHA256 hashing + JWT sessions; each account starts with the bundled 210-row synthetic employee dataset (`data/employee_attrition.csv`).
  - **CSV & Excel Upload + Live Explorer:** Drag-and-drop `.csv`, `.xlsx`, `.xls` upload with downloadable CSV schema template, schema validation, cleaning notes, and searchable/filterable/sortable SQLite explorer.
  - **Department, Satisfaction & Overtime Analytics:** Interactive charts powered by `pandas` — overall headcount (`210`), departures (`27`), attrition rate (`12.9%`), department attrition, overtime impact, satisfaction × overtime cross-tab, tenure bands, salary quartiles, and `scikit-learn` logistic regression risk scores.
  - **AI Recommendations & Q&A Studio (Groq + Offline Engine):** Generates executive briefings, top 3 risk factors, and 3 retention actions using **aggregate-only payloads** (no `emp_id` or raw personal rows sent externally). Works both offline (statistical engine) and live with `GROQ_API_KEY`. Every quoted number is verified against `pandas` tables.
  - **Report Downloads:** Executive PDF (`fpdf2`), Analytics Summary CSV, Scored Employees CSV, and plain-text briefing TXT.
  - **Responsive Dark/Light UI:** Blue, purple, and white design built with React, Vite, Tailwind CSS, Recharts, and Lucide icons.

### Dataset Schema
Required columns (case-insensitive):  
`emp_id, department, years_at_company, monthly_income, overtime, job_satisfaction, attrition`

The bundled `data/employee_attrition.csv` is **synthetic** (210 rows, generated by `data/generate_sample.py`, seed 42) and includes deliberate edge cases (`Legal`: 0.0% attrition; `Admin`: 1 employee flagged `low_sample`).

---

## 6. Reflection

Full details: [`portfolio/reflection.md`](portfolio/reflection.md)

- **What I Learned:** Clear context, constraints, and schemas dramatically improve AI outputs; combining deterministic `pandas`/`scikit-learn` analytics with guarded LLM prompts prevents math errors and hallucinations.
- **AI Tools Used:** ChatGPT, Gemini, and Claude for learning/review/drafting; Groq API inside the app for verified briefings and retention plans.
- **Challenges Faced:** Vague prompts, confident-but-wrong figures (solved with `analysis.unsupported_figures()`), protecting employee privacy (aggregate-only payloads), and fixing the Railway port mismatch (`8000 → 8080`).
- **Productivity:** AI accelerated first drafts, summaries, slide outlines, and debugging, leaving more time for testing and verification.
- **Future Goals:** Explore model evaluation & fairness auditing, move SQLite to a persistent cloud volume/PostgreSQL, and gather real HR user feedback.

---

## Run Locally
1. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
2. Optional Groq API key: copy `.env.example` to `.env` and set `GROQ_API_KEY=your_key`, **or** paste it inside **AI & Account Settings** in the app.
3. Start FastAPI (serves both `/api/*` and the built React SPA):
   ```bash
   python server.py
   ```
4. Open **http://127.0.0.1:8000** (demo login: `demo@hrpulse.ai` / `DemoPass123!`).

### Optional: Frontend Development Mode
```bash
cd frontend
npm install
npm run dev   # Vite dev server on http://localhost:5173 proxying /api -> :8000
```

### Legacy Streamlit App (Preserved)
```bash
streamlit run app.py
```

## Deploy to Production

### Primary Live Hosting: Railway (`railway.json` + `Dockerfile`)
- Deployed live at: **https://hr-attrition-insight-generator-production.up.railway.app**
- Uses the multi-stage `Dockerfile` with `/api/health` healthcheck and runtime `$PORT` (`8080`).
- Optional Railway variables: `GROQ_API_KEY`, `AUTH_SECRET`, and `HR_DB_PATH=/data/hr_analytics.db` (with a volume mounted at `/data`).

### Alternative: Docker / Render
- **Docker:**
  ```bash
  docker build -t hr-attrition-ai .
  docker run -p 8000:8000 -e GROQ_API_KEY=your_key -e AUTH_SECRET=change_me hr-attrition-ai
  ```
- **Render (optional template):** `render.yaml` is included in case you prefer deploying on Render instead of Railway.

## Testing
- **Offline core & guard tests (15/15):**
  ```bash
  python tests/run_tests.py
  ```
- **Backend, Auth, SQLite, CSV/Excel upload, AI & PDF/CSV export tests (4/4):**
  ```bash
  python -m pytest tests/test_backend.py -v
  ```
- **AI coding exercise check:**
  ```bash
  python portfolio/attrition_rate_example.py
  ```

## Project Structure
```text
server.py                  # FastAPI entrypoint (API + built frontend SPA)
analysis.py                # Pandas validation, extended analytics, offline AI Q&A & ML risk scoring
llm.py                     # Groq API integration, JSON/word-count guards & HR Q&A
app.py                     # Preserved Streamlit application
portfolio.html             # Interactive AI Learning Portfolio (embedded screenshots + live link)
portfolio/                 # Grader-ready Markdown portfolio sections & runnable Python exercise
  prompt-templates.md      # 5 before/after prompt templates with measured results & scores
  ai-coding.md             # Bug-fix write-ups (Python exercise + production fixes)
  attrition_rate_example.py # Runnable Python example verifying empty-list guard
  productivity.md          # Document summary, faculty review email & 7-slide outline
  reflection.md            # Personal learning reflection
backend/                   # SQLite database, PBKDF2/JWT auth, PDF/CSV/TXT reports & REST routes
frontend/                  # React + Vite + Tailwind + Recharts SPA (+ prebuilt dist/)
prompts/                   # Versioned Groq system prompts (briefing_v1, briefing_v2, actions_v1)
data/                      # Synthetic dataset & generator script
tests/                     # Offline (15) & backend integration (4) test suites
railway.json               # Railway Dockerfile deployment & healthcheck config
Dockerfile                 # Multi-stage production container build
render.yaml                # Optional Render Blueprint template
Procfile                   # Process entrypoint for PaaS hosts
```
