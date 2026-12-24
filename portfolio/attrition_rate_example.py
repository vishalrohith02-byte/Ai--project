"""Runnable AI coding exercise: guard against ZeroDivisionError on empty rows."""


def attrition_rate(rows: list[dict]) -> float:
    """Return attrition percentage (0.0-100.0); return 0.0 when rows is empty."""
    if not rows:
        return 0.0
    left = sum(1 for r in rows if r.get("attrition") == "Yes")
    return round(left / len(rows) * 100, 1)


if __name__ == "__main__":
    assert attrition_rate([]) == 0.0, "Empty list must not raise ZeroDivisionError"
    sample = [
        {"attrition": "Yes"},
        {"attrition": "No"},
        {"attrition": "Yes"},
        {"attrition": "No"},
    ]
    assert attrition_rate(sample) == 50.0, f"Expected 50.0, got {attrition_rate(sample)}"
    print("PASS: empty list ->", attrition_rate([]), "(label as 'no data' in UI/reports)")
    print("PASS: sample (2/4) ->", attrition_rate(sample), "%")
