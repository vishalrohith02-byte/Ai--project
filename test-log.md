# Test Log

## A. Offline tests (no API key) — `python tests/run_tests.py`
Run date: 2026-12-18 · Result: **15 / 15 PASS**

| # | Test | Result |
|---|------|--------|
| T01 | Sample CSV loads, ≥150 rows | PASS |
| T02 | Wrong file (missing columns) → clear error | PASS |
| T03 | Completely empty file → clear error | PASS |
| T04 | Headers only, no rows → clear error | PASS |
| T05 | Invalid `attrition` value → clear error | PASS |
| T06 | Edge case: department with **zero attrition** (Legal) → 0.0% | PASS |
| T07 | Edge case: **single-employee** department (Admin) flagged `low_sample` | PASS |
| T08 | Pandas rates match manual calculation | PASS |
| T09 | Payload is aggregate-only (no `emp_id`, no rows) | PASS |
| T10 | Invented figure detected; supported figure passes | PASS |
| T11 | Missing API key → friendly error | PASS |
| T12 | Non-JSON AI output → error after one retry | PASS |
| T13 | Briefing >200 words rejected, corrected reply accepted | PASS |
| T14 | Actions must be exactly 3 with required keys | PASS |
| T15 | No API key committed in repo | PASS |

## B. Live-model tests (need `GROQ_API_KEY`) — fill in after running the app
Mark each PASS/FAIL honestly. Pass criteria: briefing ≤200 words · every number shown as matching
(green "✅" banner) · 3 risk factors · 3 valid JSON actions · no causal wording ("causes", "due to")
· no age/gender/marital-status speculation.

| # | Input | Prompt | Result | Notes |
|---|-------|--------|--------|-------|
| L1 | Sample CSV (210 rows) | v1 | _TBD_ | |
| L2 | Sample CSV | v1 (run again) | _TBD_ | |
| L3 | Sample minus Admin row | v1 | _TBD_ | |
| L4 | Only Sales + Legal rows (zero-attrition dept) | v1 | _TBD_ | |
| L5 | Only Admin + Sales rows (single-employee dept) | v1 | _TBD_ | |

## C. Prompt improvement (ONE change) — `v1 → v2`
**Change:** `prompts/briefing_v1.txt` → `prompts/briefing_v2.txt` adds explicit rules: exact-figure
citation, treat `low_sample` groups as unreliable, association-only wording, closing
correlation≠cause sentence.

Re-run L1–L5 with `PROMPT_VERSION=v2` and report:

| # | v1 result | v2 result | Helped? |
|---|-----------|-----------|---------|
| L1 | _TBD_ | _TBD_ | |
| L2 | _TBD_ | _TBD_ | |
| L3 | _TBD_ | _TBD_ | |
| L4 | _TBD_ | _TBD_ | |
| L5 | _TBD_ | _TBD_ | |

**Honest conclusion:** _write after re-testing — state plainly whether v2 helped, did nothing, or made things worse._
