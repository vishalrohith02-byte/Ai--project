# 4. Productivity Using AI

Three practical AI-assisted productivity outputs created during the **HR Attrition Insight Generator** project.

---

## 1. Document Summarization

**Original Input (sample exit-review note):**
> "The HR team reviewed exit data for the year. Many leavers reported frequent overtime and low job satisfaction, especially in their first two years. Managers proposed workload reviews, a mentoring scheme and quarterly check-ins, to be piloted in one department before wider rollout."

**AI Summary:**
- Overtime and low job satisfaction were common among leavers, especially early-tenure employees (0–2 years).
- Proposed retention actions: workload reviews, a mentoring scheme, and quarterly check-ins.
- Next step: pilot the initiatives in one department before rolling out company-wide.

---

## 2. Professional Email

```text
Subject: Request for mini project review

Dear [Faculty Name],

I have completed a first version of my AI mini project, the HR Attrition
Insight Generator (HR Pulse AI). It is live at:
https://hr-attrition-insight-generator-production.up.railway.app

Could you spare 15 minutes this week to review it and suggest improvements?

Thank you for your guidance.

Regards,
[Your Name]
```

---

## 3. Slide Deck Outline (7 Slides)

1. **Title:** HR Attrition Insight Generator (HR Pulse AI)
2. **Problem:** Why employee turnover spreadsheets are hard to interpret and act on
3. **Objectives:** Analyse attrition drivers, score employee risk, explain findings responsibly
4. **Architecture:** React + Vite + Tailwind + Recharts frontend, FastAPI + `pandas` + `scikit-learn` + SQLite backend, Groq AI + offline statistical engine
5. **Live Demo:** Sign in → upload CSV/Excel → explore department, satisfaction & overtime charts → download PDF/CSV/TXT report
6. **Responsible AI:** Aggregate-only payloads (no `emp_id` or raw rows sent externally), small-sample warnings (`<5` employees), automated figure verification (`unsupported_figures == []`), correlation ≠ causation notice
7. **Limits & Next Steps:** Synthetic 210-row sample dataset; next steps include real HRIS integration, fairness auditing, and persistent cloud database volumes
