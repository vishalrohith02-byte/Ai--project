# 3. AI Coding — Bugs Found, Fixed & Verified

Two concrete examples of AI-assisted debugging and hardening: a Python logic exercise and real production bugs resolved in **HR Attrition Insight Generator**.

---

## Exercise A: Python Attrition Rate Function (`ZeroDivisionError`)

Runnable copy: [`portfolio/attrition_rate_example.py`](attrition_rate_example.py)

### Before (AI-generated code — buggy)
```python
def attrition_rate(rows):
    left = 0
    for r in rows:
        if r["attrition"] == "Yes":
            left += 1
    return left / len(rows) * 100
```

### The Bug
When `rows` is empty (`[]`) — for example, after applying a department or overtime filter that matches zero employees — `len(rows)` is `0`, so Python raises:
```text
ZeroDivisionError: division by zero
```

### After (corrected code)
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

### Verification Tests
- **Before:** `attrition_rate([])` crashes with `ZeroDivisionError`.
- **After:**
  - `attrition_rate([])` → `0.0` *(labeled `"no data"` in reports so it is not misread as zero attrition)*
  - `attrition_rate([{"attrition": "Yes"}, {"attrition": "No"}, {"attrition": "Yes"}, {"attrition": "No"}])` → `50.0`

---

## Exercise B: Production Bugs Found & Fixed in This Project

| Bug | Root Cause | Fix Applied | Verified Result |
|---|---|---|---|
| **HTTP 502 Bad Gateway on Railway** | Railway injected `PORT=8080` at runtime while the public domain initially targeted port `8000`. | Updated the Railway domain target port to `8080` (`syncStatus: ACTIVE`). | `GET /api/health` → `200 OK` (`{"status":"ok"}`) |
| **SPA path-traversal exposure** | `server.py` joined `FRONTEND_DIST / full_path` without verifying the resolved path stayed inside `dist/`. | Added `target.resolve().is_relative_to(dist_root)` check before serving files in `server.py`. | `GET /../../etc/passwd` safely returns SPA fallback |
| **SQLite volume directory crash** | Mounting a persistent volume via `HR_DB_PATH=/data/hr_analytics.db` fails if parent folder does not exist. | Added `db_path.parent.mkdir(parents=True, exist_ok=True)` in `backend/database.py`. | Works cleanly on both local disk and cloud volumes |
| **No-API-key dead end in AI chat** | Clicking starter questions without a `GROQ_API_KEY` returned a `400` error. | Added deterministic aggregate-only `answer_statistical_question()` in `analysis.py` with `mode="statistical"`. | Verified offline answers (`unsupported_figures: []`) |
