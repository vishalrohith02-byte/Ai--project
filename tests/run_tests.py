"""Offline test runner (no API key needed).  Run:  python tests/run_tests.py
Live-model tests (T11-T14) are run manually in the app - see test-log.md."""
import io
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import analysis, llm  # noqa: E402

SAMPLE = ROOT / "data" / "employee_attrition.csv"
results = []


def test(name):
    def deco(fn):
        try:
            fn(); results.append((name, "PASS", ""))
        except Exception as exc:  # noqa: BLE001
            results.append((name, "FAIL", f"{type(exc).__name__}: {exc}"))
        return fn
    return deco


def csv(text):
    return io.StringIO(text)

HEADER = "emp_id,department,years_at_company,monthly_income,overtime,job_satisfaction,attrition\n"


def sample():
    df, _ = analysis.validate_and_clean(analysis.load_csv(SAMPLE))
    return df


@test("T01 Sample CSV loads, >=150 rows, no cleaning notes")
def _():
    df, notes = analysis.validate_and_clean(analysis.load_csv(SAMPLE))
    assert len(df) >= 150 and notes == []


@test("T02 Wrong file (missing columns) -> clear error")
def _():
    try:
        analysis.validate_and_clean(analysis.load_csv(csv("a,b\n1,2\n")))
    except analysis.DataError as e:
        assert "missing required column" in str(e)
    else:
        raise AssertionError("no error raised")


@test("T03 Completely empty file -> clear error")
def _():
    try:
        analysis.load_csv(csv(""))
    except analysis.DataError as e:
        assert "empty" in str(e).lower()
    else:
        raise AssertionError("no error raised")


@test("T04 Headers only, no rows -> clear error")
def _():
    try:
        analysis.load_csv(csv(HEADER))
    except analysis.DataError as e:
        assert "no data rows" in str(e)
    else:
        raise AssertionError("no error raised")


@test("T05 Invalid attrition value ('Maybe') -> clear error")
def _():
    try:
        analysis.validate_and_clean(analysis.load_csv(csv(HEADER + "E1,Sales,2,30000,Yes,3,Maybe\n")))
    except analysis.DataError as e:
        assert "attrition" in str(e)
    else:
        raise AssertionError("no error raised")


@test("T06 Edge case: department with zero attrition shows 0.0%")
def _():
    t = analysis.attrition_by(sample(), "department").set_index("group")
    assert t.loc["Legal", "left"] == 0 and t.loc["Legal", "attrition_rate_pct"] == 0.0


@test("T07 Edge case: single-employee department flagged low_sample")
def _():
    t = analysis.attrition_by(sample(), "department").set_index("group")
    assert t.loc["Admin", "employees"] == 1 and bool(t.loc["Admin", "low_sample"])


@test("T08 Rates match independent manual calculation")
def _():
    df = sample()
    t = analysis.attrition_by(df, "overtime").set_index("group")
    for v in ("Yes", "No"):
        sub = df[df.overtime == v]
        manual = round((sub.attrition == "Yes").sum() / len(sub) * 100, 1)
        assert t.loc[v, "attrition_rate_pct"] == manual


@test("T09 Payload is aggregate-only (no emp_id, no row-level data, small)")
def _():
    s = analysis.compute_summary(sample())
    p = analysis.build_payload(s)
    assert "emp_id" not in p and not re.search(r"E\d{4}", p) and "monthly_income" not in p
    assert len(p) < 5000


@test("T10 Invented figure is detected; supported figure passes")
def _():
    s = analysis.compute_summary(sample()); a = analysis.allowed_numbers(s)
    assert analysis.unsupported_figures("Sales attrition is 26.7%", a) == []
    assert analysis.unsupported_figures("Sales attrition is 61.3%", a) == ["61.3"]


@test("T11 Missing API key -> friendly LLMError")
def _():
    import os
    old = os.environ.pop("GROQ_API_KEY", None)
    orig = llm.get_api_key; llm.get_api_key = lambda: None
    try:
        llm._chat("s", "u")
    except llm.LLMError as e:
        assert "GROQ_API_KEY" in str(e)
    else:
        raise AssertionError("no error raised")
    finally:
        llm.get_api_key = orig
        if old: os.environ["GROQ_API_KEY"] = old


@test("T12 Invalid AI output (not JSON) -> LLMError after retry")
def _():
    calls = []
    orig = llm._chat; llm._chat = lambda s, u: calls.append(1) or "sorry, here is text"
    try:
        llm.generate_briefing("{}")
    except llm.LLMError as e:
        assert "invalid output" in str(e) and len(calls) == 2
    else:
        raise AssertionError("no error raised")
    finally:
        llm._chat = orig


@test("T13 Briefing over 200 words is rejected, then accepted when corrected")
def _():
    good = {"briefing": "word " * 50, "risk_factors": [{"factor": "f", "figure": "x"}] * 3}
    long = dict(good, briefing="word " * 250)
    replies = iter([json.dumps(long), json.dumps(good)])
    orig = llm._chat; llm._chat = lambda s, u: next(replies)
    try:
        assert len(llm.generate_briefing("{}")["briefing"].split()) == 50
    finally:
        llm._chat = orig


@test("T14 Actions must be exactly 3 with action/target_group/reason")
def _():
    bad = {"actions": [{"action": "a", "target_group": "b", "reason": "c"}]}
    orig = llm._chat; llm._chat = lambda s, u: json.dumps(bad)
    try:
        llm.generate_actions("{}", [])
    except llm.LLMError:
        pass
    else:
        raise AssertionError("no error raised")
    finally:
        llm._chat = orig


@test("T15 No API key committed anywhere in the repo")
def _():
    for p in ROOT.rglob("*"):
        if p.is_file() and p.suffix in {".py", ".txt", ".md", ".toml", ".example", ".csv"} and ".git" not in p.parts:
            assert not re.search(r"gsk_[A-Za-z0-9]{20,}", p.read_text(errors="ignore")), p
    assert not (ROOT / ".env").exists()


if __name__ == "__main__":
    for n, status, msg in results:
        print(f"{status}  {n}" + (f"   <- {msg}" if msg else ""))
    failed = sum(1 for _, s, _ in results if s == "FAIL")
    print(f"\n{len(results) - failed}/{len(results)} passed")
    sys.exit(1 if failed else 0)
