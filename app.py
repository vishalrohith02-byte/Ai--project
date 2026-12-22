"""HR Attrition Insight Generator - Streamlit app (AI-06)."""
import json
from pathlib import Path

import pandas as pd
import streamlit as st

import analysis
import llm

st.set_page_config(page_title="HR Attrition Insight Generator", page_icon="📉", layout="wide")
SAMPLE = Path(__file__).parent / "data" / "employee_attrition.csv"

st.title("📉 HR Attrition Insight Generator")
st.caption("Upload an employee dataset and get a data-backed attrition briefing for leadership. "
           f"Model: `{llm.MODEL}` via Groq · Prompt version: `{llm.PROMPT_VERSION}`")

with st.sidebar:
    st.header("Data")
    uploaded = st.file_uploader("Upload employee_attrition.csv", type="csv")
    use_sample = st.checkbox("Use bundled sample data", value=False,
                             help="Synthetic data - no real employees.")
    st.markdown("**Required columns**\n\n" + ", ".join(f"`{c}`" for c in analysis.REQUIRED_COLUMNS))
    st.info("Only aggregated tables are sent to the AI. Employee rows and IDs never leave this app. "
            "Do not upload real personal or confidential data.")

source = uploaded if uploaded is not None else (SAMPLE if use_sample else None)
if source is None:
    st.info("Upload a CSV or tick **Use bundled sample data** in the sidebar to begin.")
    st.stop()

# ---------- Load, validate, preview ----------
try:
    raw = analysis.load_csv(source)
    df, notes = analysis.validate_and_clean(raw)
except analysis.DataError as exc:
    st.error(f"❌ {exc}")
    st.stop()
for n in notes:
    st.warning(n)

st.subheader("1 · Data preview")
st.dataframe(df.drop(columns=["left"]).head(50), use_container_width=True)
st.caption(f"{len(df)} employees · {df['department'].nunique()} departments")

# ---------- Pandas analysis ----------
summary = analysis.compute_summary(df)
o = summary["overall"]
st.subheader("2 · Attrition dashboard")
c1, c2, c3 = st.columns(3)
c1.metric("Employees", o["employees"])
c2.metric("Left the company", o["left"])
c3.metric("Overall attrition", f"{o['attrition_rate_pct']}%")

LABELS = {"by_department": "Department", "by_overtime": "Overtime", "by_job_satisfaction": "Job satisfaction (1-4)"}
left_col, right_col = st.columns(2)
with left_col:
    st.markdown("**Attrition rate by department (%)**")
    st.bar_chart(summary["by_department"].set_index("group")["attrition_rate_pct"])
with right_col:
    st.markdown("**Attrition rate by overtime (%)**")
    st.bar_chart(summary["by_overtime"].set_index("group")["attrition_rate_pct"])
st.markdown("**Attrition rate by job satisfaction (%)**")
st.bar_chart(summary["by_job_satisfaction"].set_index("group")["attrition_rate_pct"])

with st.expander("View computed tables (this is exactly what the AI receives)"):
    for key, label in LABELS.items():
        st.markdown(f"**{label}**")
        st.dataframe(summary[key], use_container_width=True, hide_index=True)
    if summary["by_department"]["low_sample"].any():
        st.caption("⚠️ Groups flagged `low_sample` have fewer than "
                   f"{analysis.MIN_GROUP_SIZE} employees - their rates are not reliable.")

# ---------- AI insights ----------
st.subheader("3 · AI leadership briefing")
if st.button("Generate briefing", type="primary"):
    payload = analysis.build_payload(summary)
    try:
        with st.spinner("Asking Groq..."):
            result = llm.generate_briefing(payload)
            actions = llm.generate_actions(payload, result["risk_factors"])
        st.session_state["result"] = {"data": result, "actions": actions,
                                      "allowed": analysis.allowed_numbers(summary)}
    except llm.LLMError as exc:
        st.session_state.pop("result", None)
        st.error(f"❌ {exc}")

res = st.session_state.get("result")
if res:
    allowed = res["allowed"]
    data, actions = res["data"], res["actions"]
    all_text = data["briefing"] + " " + " ".join(f["figure"] + " " + f["factor"] for f in data["risk_factors"]) \
        + " " + " ".join(a["reason"] for a in actions)
    bad = analysis.unsupported_figures(all_text, allowed)
    if bad:
        st.warning("⚠️ The AI quoted number(s) not found in the computed tables: "
                   + ", ".join(bad) + ". Treat those statements as unverified.")
    else:
        st.success("✅ Every figure quoted by the AI matches the computed tables.")

    st.markdown("#### Leadership briefing")
    st.write(data["briefing"])
    st.caption(f"{len(data['briefing'].split())} words")

    st.markdown("#### Top 3 risk factors")
    for i, f in enumerate(data["risk_factors"], 1):
        st.markdown(f"**{i}. {f['factor']}** — _{f['figure']}_")

    st.markdown("#### Suggested retention actions (JSON)")
    st.json(actions)
    st.dataframe(pd.DataFrame(actions), use_container_width=True, hide_index=True)

    st.caption("⚠️ Responsible AI: these are statistical associations in aggregated data. "
               "Correlation does not prove cause. No conclusions are drawn from personal attributes.")

    report = ("HR ATTRITION BRIEFING\n=====================\n\n" + data["briefing"]
              + "\n\nTOP 3 RISK FACTORS\n" + "\n".join(f"{i}. {f['factor']} ({f['figure']})"
                                                       for i, f in enumerate(data["risk_factors"], 1))
              + "\n\nRETENTION ACTIONS\n" + json.dumps(actions, indent=2)
              + "\n\nNote: correlation does not prove cause.\n")
    st.download_button("⬇️ Download briefing (.txt)", report, file_name="attrition_briefing.txt",
                       mime="text/plain")
