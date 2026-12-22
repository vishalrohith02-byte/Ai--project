"""All counting, rates and filtering is done here with pandas - never by the LLM."""
import io
import json
import re

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

REQUIRED_COLUMNS = [
    "emp_id", "department", "years_at_company", "monthly_income",
    "overtime", "job_satisfaction", "attrition",
]
MIN_GROUP_SIZE = 5   # groups smaller than this are flagged "low sample"
SATISFACTION_LABELS = {
    1: "1 - Low",
    2: "2 - Fair",
    3: "3 - Good",
    4: "4 - High",
}


class DataError(Exception):
    """Raised with a user-friendly message when the uploaded file is unusable."""


def load_csv(file) -> pd.DataFrame:
    try:
        df = pd.read_csv(file)
    except pd.errors.EmptyDataError:
        raise DataError("The file is empty. Please upload a CSV with data rows.")
    except Exception as exc:
        raise DataError(f"Could not read the file as CSV ({exc}).")
    if df.empty:
        raise DataError("The file has headers but no data rows.")
    return df


def load_dataset_bytes(content: bytes, filename: str) -> pd.DataFrame:
    """Load an uploaded CSV or Excel file from raw bytes."""
    if not content:
        raise DataError("The uploaded file is empty.")
    ext = (filename or "").lower().rsplit(".", 1)[-1] if "." in (filename or "") else "csv"
    if ext == "csv":
        for encoding in ("utf-8", "utf-8-sig", "latin-1"):
            try:
                return load_csv(io.BytesIO(content)) if encoding == "utf-8" else pd.read_csv(io.BytesIO(content), encoding=encoding)
            except DataError:
                raise
            except UnicodeDecodeError:
                continue
            except pd.errors.EmptyDataError:
                raise DataError("The file is empty. Please upload a CSV with data rows.")
            except Exception as exc:
                raise DataError(f"Could not read the file as CSV ({exc}).")
        raise DataError("Could not decode the CSV file text encoding.")
    if ext in ("xlsx", "xls"):
        try:
            df = pd.read_excel(io.BytesIO(content))
        except Exception as exc:
            raise DataError(f"Could not read the Excel file ({exc}).")
        if df.empty:
            raise DataError("The Excel sheet has no data rows.")
        return df
    raise DataError(f"Unsupported file format '.{ext}'. Please upload a .csv, .xlsx, or .xls file.")


def validate_and_clean(df: pd.DataFrame):
    """Return (clean_df, notes). Raises DataError for unusable files."""
    notes = []
    df = df.copy()
    df.columns = [str(c).strip().lower() for c in df.columns]

    missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
    if missing:
        raise DataError(
            "Wrong file: missing required column(s): " + ", ".join(missing)
            + ". Expected: " + ", ".join(REQUIRED_COLUMNS) + "."
        )
    df = df[REQUIRED_COLUMNS]

    for col in ("overtime", "attrition"):
        df[col] = df[col].astype(str).str.strip().str.title()
        bad = sorted(set(df[col]) - {"Yes", "No"})
        if bad:
            raise DataError(f"Column '{col}' must contain only Yes/No. Found: {bad[:5]}")

    for col in ("years_at_company", "monthly_income", "job_satisfaction"):
        df[col] = pd.to_numeric(df[col], errors="coerce")
    df["department"] = df["department"].astype(str).str.strip()

    before = len(df)
    df = df.dropna()
    df = df[df["department"].ne("") & df["department"].str.lower().ne("nan")]
    df = df[df["job_satisfaction"].between(1, 4)]
    if before - len(df):
        notes.append(f"Dropped {before - len(df)} row(s) with missing values or "
                     "job_satisfaction outside 1-4.")
    dups = df.duplicated("emp_id").sum()
    if dups:
        df = df.drop_duplicates("emp_id")
        notes.append(f"Dropped {dups} duplicate emp_id row(s).")
    if df.empty:
        raise DataError("No valid rows remain after cleaning the data.")

    df["job_satisfaction"] = df["job_satisfaction"].astype(int)
    df["left"] = (df["attrition"] == "Yes").astype(int)
    if len(df) < 150:
        notes.append(f"Only {len(df)} rows - the assignment minimum is 150; "
                     "rates may be unstable.")
    return df.reset_index(drop=True), notes


def attrition_by(df: pd.DataFrame, col: str) -> pd.DataFrame:
    g = df.groupby(col).agg(employees=("emp_id", "count"), left=("left", "sum")).reset_index()
    g = g.rename(columns={col: "group"})
    g["attrition_rate_pct"] = (g["left"] / g["employees"] * 100).round(1)
    g["low_sample"] = g["employees"] < MIN_GROUP_SIZE
    g["group"] = g["group"].astype(str)
    return g.sort_values(["attrition_rate_pct", "employees"], ascending=False).reset_index(drop=True)


def compute_summary(df: pd.DataFrame) -> dict:
    return {
        "overall": {
            "employees": int(len(df)),
            "left": int(df["left"].sum()),
            "attrition_rate_pct": float(round(df["left"].mean() * 100, 1)),
        },
        "by_department": attrition_by(df, "department"),
        "by_overtime": attrition_by(df, "overtime"),
        "by_job_satisfaction": attrition_by(df, "job_satisfaction").sort_values("group"),
    }


def build_payload(summary: dict) -> str:
    """JSON string sent to the LLM: aggregated tables only, no employee rows/IDs."""
    payload = {"overall": summary["overall"]}
    for key in ("by_department", "by_overtime", "by_job_satisfaction"):
        payload[key] = summary[key].to_dict(orient="records")
    text = json.dumps(payload, default=int, indent=1)
    assert "emp_id" not in text, "Employee identifiers must never be sent to the API"
    return text


def allowed_numbers(summary: dict) -> set:
    nums = {1.0, 2.0, 3.0, 4.0, 5.0}   # small ordinals ("3 actions", satisfaction 1-4)
    o = summary["overall"]
    nums |= {float(o["employees"]), float(o["left"]), float(o["attrition_rate_pct"])}
    for key in ("by_department", "by_overtime", "by_job_satisfaction"):
        t = summary[key]
        nums |= set(map(float, t["employees"])) | set(map(float, t["left"]))
        nums |= set(map(float, t["attrition_rate_pct"]))
    return nums


def unsupported_figures(text: str, allowed: set, tol: float = 0.05) -> list:
    """Numbers quoted in `text` that do not appear in the computed tables."""
    found = re.findall(r"\d+(?:\.\d+)?", text.replace(",", ""))
    return sorted({n for n in found if not any(abs(float(n) - a) <= tol for a in allowed)})


def compute_employee_risk_scores(df: pd.DataFrame) -> tuple[pd.Series, list[dict]]:
    """Estimate attrition probability (0-100) per row and standardized drivers from the real dataset."""
    if len(df) < 20 or df["left"].nunique() < 2:
        base_rate = round(float(df["left"].mean() * 100), 1) if len(df) else 0.0
        return pd.Series([base_rate] * len(df), index=df.index), []

    feature_cols = ["department", "overtime", "years_at_company", "monthly_income", "job_satisfaction"]
    X = df[feature_cols].copy()
    y = df["left"].astype(int)

    preprocessor = ColumnTransformer(
        transformers=[
            ("cat", OneHotEncoder(handle_unknown="ignore"), ["department", "overtime"]),
            ("num", StandardScaler(), ["years_at_company", "monthly_income", "job_satisfaction"]),
        ]
    )
    model = Pipeline([
        ("prep", preprocessor),
        ("clf", LogisticRegression(max_iter=1000, class_weight="balanced", random_state=42)),
    ])
    model.fit(X, y)
    probs = (model.predict_proba(X)[:, 1] * 100).round(1)

    feature_names = model.named_steps["prep"].get_feature_names_out()
    coefs = model.named_steps["clf"].coef_[0]
    drivers = []
    for raw_name, coef in zip(feature_names, coefs):
        clean_name = (
            raw_name.replace("cat__department_", "Dept: ")
            .replace("cat__overtime_", "Overtime: ")
            .replace("num__years_at_company", "Years at Company")
            .replace("num__monthly_income", "Monthly Income")
            .replace("num__job_satisfaction", "Job Satisfaction")
        )
        drivers.append({
            "feature": clean_name,
            "coefficient": round(float(coef), 3),
            "direction": "increases_risk" if coef > 0 else "reduces_risk",
        })
    drivers.sort(key=lambda d: abs(d["coefficient"]), reverse=True)
    return pd.Series(probs, index=df.index), drivers[:8]


def _band_attrition(df: pd.DataFrame, band_series: pd.Series, order: list[str] | None = None) -> list[dict]:
    temp = df.assign(_band=band_series.astype(str))
    g = temp.groupby("_band", observed=False).agg(
        employees=("emp_id", "count"),
        left=("left", "sum"),
        avg_income=("monthly_income", "mean"),
    ).reset_index()
    g["stayed"] = g["employees"] - g["left"]
    g["attrition_rate_pct"] = (g["left"] / g["employees"] * 100).round(1)
    g["avg_income"] = g["avg_income"].round(0).astype(int)
    g["low_sample"] = g["employees"] < MIN_GROUP_SIZE
    g = g.rename(columns={"_band": "group"})
    if order:
        order_map = {name: i for i, name in enumerate(order)}
        g["_order"] = g["group"].map(lambda x: order_map.get(x, 999))
        g = g.sort_values("_order").drop(columns=["_order"])
    return g.to_dict(orient="records")


def compute_extended_analytics(df: pd.DataFrame) -> dict:
    """Compute rich, real-dataset analytics for the web dashboard and reports."""
    summary = compute_summary(df)
    risk_scores, feature_drivers = compute_employee_risk_scores(df)
    df_with_risk = df.copy()
    df_with_risk["risk_score"] = risk_scores

    total_emp = int(len(df))
    total_left = int(df["left"].sum())
    total_stayed = total_emp - total_left
    overall_rate = float(round(df["left"].mean() * 100, 1))
    overtime_yes = int((df["overtime"] == "Yes").sum())

    overall = {
        "employees": total_emp,
        "left": total_left,
        "stayed": total_stayed,
        "attrition_rate_pct": overall_rate,
        "avg_monthly_income": int(round(df["monthly_income"].mean())),
        "median_monthly_income": int(round(df["monthly_income"].median())),
        "avg_years_at_company": round(float(df["years_at_company"].mean()), 1),
        "overtime_pct": round(float(overtime_yes / total_emp * 100), 1),
        "avg_job_satisfaction": round(float(df["job_satisfaction"].mean()), 2),
        "high_risk_count": int((df_with_risk["risk_score"] >= 60).sum()),
    }

    dept_df = df_with_risk.groupby("department").agg(
        employees=("emp_id", "count"),
        left=("left", "sum"),
        avg_income=("monthly_income", "mean"),
        avg_tenure=("years_at_company", "mean"),
        avg_satisfaction=("job_satisfaction", "mean"),
        overtime_count=("overtime", lambda s: int((s == "Yes").sum())),
        avg_risk_score=("risk_score", "mean"),
    ).reset_index().rename(columns={"department": "group"})
    dept_df["stayed"] = dept_df["employees"] - dept_df["left"]
    dept_df["attrition_rate_pct"] = (dept_df["left"] / dept_df["employees"] * 100).round(1)
    dept_df["overtime_pct"] = (dept_df["overtime_count"] / dept_df["employees"] * 100).round(1)
    dept_df["avg_income"] = dept_df["avg_income"].round(0).astype(int)
    dept_df["avg_tenure"] = dept_df["avg_tenure"].round(1)
    dept_df["avg_satisfaction"] = dept_df["avg_satisfaction"].round(2)
    dept_df["avg_risk_score"] = dept_df["avg_risk_score"].round(1)
    dept_df["low_sample"] = dept_df["employees"] < MIN_GROUP_SIZE
    dept_df = dept_df.sort_values(["attrition_rate_pct", "employees"], ascending=False).reset_index(drop=True)

    overtime_df = df.groupby("overtime").agg(
        employees=("emp_id", "count"),
        left=("left", "sum"),
        avg_income=("monthly_income", "mean"),
    ).reset_index().rename(columns={"overtime": "group"})
    overtime_df["stayed"] = overtime_df["employees"] - overtime_df["left"]
    overtime_df["attrition_rate_pct"] = (overtime_df["left"] / overtime_df["employees"] * 100).round(1)
    overtime_df["avg_income"] = overtime_df["avg_income"].round(0).astype(int)
    overtime_df["low_sample"] = overtime_df["employees"] < MIN_GROUP_SIZE
    overtime_df = overtime_df.sort_values(["attrition_rate_pct", "employees"], ascending=False).reset_index(drop=True)

    sat_df = summary["by_job_satisfaction"].copy()
    sat_df["stayed"] = sat_df["employees"] - sat_df["left"]
    sat_df["label"] = sat_df["group"].astype(int).map(lambda x: SATISFACTION_LABELS.get(x, str(x)))

    tenure_bins = [-0.01, 1.0, 3.0, 5.0, 8.0, 1000.0]
    tenure_labels = ["0-1 yr", "1-3 yrs", "3-5 yrs", "5-8 yrs", "8+ yrs"]
    tenure_series = pd.cut(df["years_at_company"], bins=tenure_bins, labels=tenure_labels)
    by_tenure = _band_attrition(df, tenure_series, tenure_labels)

    if df["monthly_income"].nunique() >= 4 and len(df) >= 8:
        q_bands, bins = pd.qcut(df["monthly_income"], q=4, labels=False, retbins=True, duplicates="drop")
        band_names = []
        for idx in q_bands:
            if pd.isna(idx):
                band_names.append("Other")
            else:
                i = int(idx)
                lo = int(round(bins[i] / 1000.0))
                hi = int(round(bins[i + 1] / 1000.0))
                band_names.append(f"${lo}k-${hi}k")
        ordered_income = [
            f"${int(round(bins[i] / 1000.0))}k-${int(round(bins[i + 1] / 1000.0))}k"
            for i in range(len(bins) - 1)
        ]
        by_income = _band_attrition(df, pd.Series(band_names, index=df.index), ordered_income)
    else:
        by_income = _band_attrition(df, pd.Series(["All Income Levels"] * len(df), index=df.index))

    matrix_rows = []
    for dept in dept_df["group"].tolist():
        sub = df[df["department"] == dept]
        yes_sub = sub[sub["overtime"] == "Yes"]
        no_sub = sub[sub["overtime"] == "No"]
        matrix_rows.append({
            "department": dept,
            "overtime_yes_total": int(len(yes_sub)),
            "overtime_yes_left": int(yes_sub["left"].sum()),
            "overtime_yes_rate": round(float(yes_sub["left"].mean() * 100), 1) if len(yes_sub) else None,
            "overtime_no_total": int(len(no_sub)),
            "overtime_no_left": int(no_sub["left"].sum()),
            "overtime_no_rate": round(float(no_sub["left"].mean() * 100), 1) if len(no_sub) else None,
        })

    income_comp = []
    for dept in dept_df["group"].tolist():
        sub = df[df["department"] == dept]
        left_sub = sub[sub["left"] == 1]
        stayed_sub = sub[sub["left"] == 0]
        income_comp.append({
            "department": dept,
            "avg_income_left": int(round(left_sub["monthly_income"].mean())) if len(left_sub) else None,
            "avg_income_stayed": int(round(stayed_sub["monthly_income"].mean())) if len(stayed_sub) else None,
        })

    # Satisfaction x Overtime cross-tab matrix
    sat_ot_matrix = []
    for level in sorted(df["job_satisfaction"].unique().tolist()):
        sub = df[df["job_satisfaction"] == level]
        yes_sub = sub[sub["overtime"] == "Yes"]
        no_sub = sub[sub["overtime"] == "No"]
        sat_ot_matrix.append({
            "level": int(level),
            "label": SATISFACTION_LABELS.get(int(level), str(level)),
            "employees": int(len(sub)),
            "left": int(sub["left"].sum()),
            "overall_rate": round(float(sub["left"].mean() * 100), 1) if len(sub) else 0.0,
            "overtime_yes_total": int(len(yes_sub)),
            "overtime_yes_left": int(yes_sub["left"].sum()),
            "overtime_yes_rate": round(float(yes_sub["left"].mean() * 100), 1) if len(yes_sub) else 0.0,
            "overtime_no_total": int(len(no_sub)),
            "overtime_no_left": int(no_sub["left"].sum()),
            "overtime_no_rate": round(float(no_sub["left"].mean() * 100), 1) if len(no_sub) else 0.0,
        })

    # Enrich overtime rows with average satisfaction and tenure
    ot_details = []
    for rec in overtime_df.to_dict(orient="records"):
        sub = df[df["overtime"] == rec["group"]]
        rec["avg_satisfaction"] = round(float(sub["job_satisfaction"].mean()), 2) if len(sub) else 0.0
        rec["avg_tenure"] = round(float(sub["years_at_company"].mean()), 1) if len(sub) else 0.0
        ot_details.append(rec)

    return {
        "overall": overall,
        "by_department": dept_df.drop(columns=["overtime_count"]).to_dict(orient="records"),
        "by_overtime": ot_details,
        "by_job_satisfaction": sat_df.to_dict(orient="records"),
        "by_tenure": by_tenure,
        "by_income": by_income,
        "dept_overtime_matrix": matrix_rows,
        "satisfaction_overtime_matrix": sat_ot_matrix,
        "income_comparison": income_comp,
        "feature_drivers": feature_drivers,
        "risk_scores": risk_scores.tolist(),
    }


def generate_statistical_report(summary: dict) -> tuple[dict, list[dict]]:
    """Build a deterministic, aggregate-only statistical briefing and actions from pandas tables."""
    o = summary["overall"]
    dept_df = summary["by_department"]
    ot_df = summary["by_overtime"]
    sat_df = summary["by_job_satisfaction"].sort_values("attrition_rate_pct", ascending=False)

    reliable_depts = dept_df[~dept_df["low_sample"]]
    top_dept = (reliable_depts.iloc[0] if not reliable_depts.empty else dept_df.iloc[0])
    low_sample_depts = dept_df[dept_df["low_sample"]]

    top_ot = ot_df.iloc[0]
    other_ot = ot_df.iloc[-1]
    top_sat = sat_df.iloc[0]

    low_sample_note = ""
    if not low_sample_depts.empty:
        names = ", ".join(f"{r['group']} ({int(r['employees'])})" for _, r in low_sample_depts.iterrows())
        low_sample_note = f" Low-sample groups ({names}) have too few employees to draw reliable conclusions."

    briefing = (
        f"Across {o['employees']} employees, {o['left']} departed, yielding an overall attrition rate of "
        f"{o['attrition_rate_pct']}%. Among reliable departments, {top_dept['group']} coincides with the highest "
        f"attrition rate at {top_dept['attrition_rate_pct']}% ({int(top_dept['left'])} of {int(top_dept['employees'])}). "
        f"Overtime = {top_ot['group']} is associated with {top_ot['attrition_rate_pct']}% attrition "
        f"({int(top_ot['left'])} of {int(top_ot['employees'])}), compared with {other_ot['attrition_rate_pct']}% "
        f"for Overtime = {other_ot['group']}. Job satisfaction level {top_sat['group']} shows "
        f"{top_sat['attrition_rate_pct']}% attrition ({int(top_sat['left'])} of {int(top_sat['employees'])})."
        f"{low_sample_note} These patterns are statistical correlations and do not prove cause."
    )

    risk_factors = [
        {
            "factor": f"Elevated attrition in {top_dept['group']}",
            "figure": f"{top_dept['group']}: {top_dept['attrition_rate_pct']}% ({int(top_dept['left'])} of {int(top_dept['employees'])})",
        },
        {
            "factor": f"Overtime ({top_ot['group']}) association",
            "figure": f"Overtime {top_ot['group']}: {top_ot['attrition_rate_pct']}% ({int(top_ot['left'])} of {int(top_ot['employees'])})",
        },
        {
            "factor": f"Job satisfaction level {top_sat['group']} turnover",
            "figure": f"Satisfaction {top_sat['group']}: {top_sat['attrition_rate_pct']}% ({int(top_sat['left'])} of {int(top_sat['employees'])})",
        },
    ]

    actions = [
        {
            "action": f"Conduct targeted retention interviews and workload reviews in {top_dept['group']}",
            "target_group": str(top_dept["group"]),
            "reason": f"{top_dept['group']} records {top_dept['attrition_rate_pct']}% attrition ({int(top_dept['left'])} departures).",
        },
        {
            "action": "Rebalance overtime scheduling and audit after-hours workload",
            "target_group": f"Overtime: {top_ot['group']}",
            "reason": f"Overtime = {top_ot['group']} coincides with {top_ot['attrition_rate_pct']}% attrition vs {other_ot['attrition_rate_pct']}%.",
        },
        {
            "action": f"Launch pulse check-ins and manager coaching for satisfaction level {top_sat['group']}",
            "target_group": f"Job Satisfaction {top_sat['group']}",
            "reason": f"Satisfaction level {top_sat['group']} shows {top_sat['attrition_rate_pct']}% attrition ({int(top_sat['left'])} of {int(top_sat['employees'])}).",
        },
    ]

    return {"briefing": briefing, "risk_factors": risk_factors}, actions


def answer_statistical_question(summary: dict, question: str) -> str:
    """Deterministic, aggregate-only answer engine when no Groq API key is configured."""
    q = (question or "").lower()
    o = summary["overall"]
    dept_df = summary["by_department"]
    ot_df = summary["by_overtime"]
    sat_df = summary["by_job_satisfaction"].sort_values("group")

    reliable_depts = dept_df[~dept_df["low_sample"]]
    low_sample_depts = dept_df[dept_df["low_sample"]]
    top_dept = reliable_depts.iloc[0] if not reliable_depts.empty else dept_df.iloc[0]
    ot_yes = ot_df[ot_df["group"] == "Yes"]
    ot_no = ot_df[ot_df["group"] == "No"]
    yes_rate = float(ot_yes.iloc[0]["attrition_rate_pct"]) if not ot_yes.empty else 0.0
    yes_left = int(ot_yes.iloc[0]["left"]) if not ot_yes.empty else 0
    yes_tot = int(ot_yes.iloc[0]["employees"]) if not ot_yes.empty else 0
    no_rate = float(ot_no.iloc[0]["attrition_rate_pct"]) if not ot_no.empty else 0.0
    no_left = int(ot_no.iloc[0]["left"]) if not ot_no.empty else 0
    no_tot = int(ot_no.iloc[0]["employees"]) if not ot_no.empty else 0

    parts = []
    if any(k in q for k in ("sample", "small", "caution", "unreliable", "low")):
        if not low_sample_depts.empty:
            listed = ", ".join(
                f"{r['group']} ({int(r['employees'])} employee{'s' if int(r['employees']) != 1 else ''}, {r['attrition_rate_pct']}%)"
                for _, r in low_sample_depts.iterrows()
            )
            parts.append(
                f"Departments flagged as low_sample (<5 employees): {listed}. "
                "Their percentage rates are unstable and should not drive major policy decisions."
            )
        else:
            parts.append("No departments in this dataset fall below the 5-employee reliability threshold.")

    if any(k in q for k in ("satisfaction", "happy", "morale", "score")):
        sat_lines = ", ".join(
            f"Level {r['group']}: {r['attrition_rate_pct']}% ({int(r['left'])}/{int(r['employees'])})"
            for _, r in sat_df.iterrows()
        )
        parts.append(f"Attrition by job satisfaction (1=Low to 4=High) — {sat_lines}.")

    if any(k in q for k in ("overtime", "hour", "workload", "burnout")):
        parts.append(
            f"Employees working overtime show {yes_rate}% attrition ({yes_left} of {yes_tot}), "
            f"compared with {no_rate}% ({no_left} of {no_tot}) for non-overtime staff."
        )

    if any(k in q for k in ("department", "team", "highest", "dept", "zero")):
        top_lines = ", ".join(
            f"{r['group']}: {r['attrition_rate_pct']}% ({int(r['left'])}/{int(r['employees'])})"
            for _, r in reliable_depts.head(3).iterrows()
        )
        parts.append(
            f"Among reliable departments (>=5 employees), the highest attrition is in {top_dept['group']} "
            f"at {top_dept['attrition_rate_pct']}% ({int(top_dept['left'])} of {int(top_dept['employees'])}). "
            f"Top groups: {top_lines}."
        )

    if any(k in q for k in ("90", "plan", "action", "reduce", "retain", "retention", "suggest", "recommend")):
        worst_sat = sat_df.sort_values("attrition_rate_pct", ascending=False).iloc[0]
        parts.append(
            f"Suggested 90-day focus: (1) Run stay interviews in {top_dept['group']} "
            f"({top_dept['attrition_rate_pct']}% attrition); (2) Rebalance overtime shifts where attrition "
            f"reaches {yes_rate}% vs {no_rate}% without overtime; (3) Schedule manager pulse check-ins "
            f"for satisfaction level {worst_sat['group']} ({worst_sat['attrition_rate_pct']}% attrition)."
        )

    if not parts:
        parts.append(
            f"Overall dataset snapshot: {o['employees']} employees, {o['left']} left ({o['attrition_rate_pct']}% attrition). "
            f"Highest reliable department: {top_dept['group']} ({top_dept['attrition_rate_pct']}%). "
            f"Overtime Yes: {yes_rate}% ({yes_left}/{yes_tot}) vs Overtime No: {no_rate}% ({no_left}/{no_tot})."
        )

    parts.append("Note: Computed strictly from aggregated pandas tables. Correlation does not prove causation.")
    return " ".join(parts)
