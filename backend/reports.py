"""PDF and CSV report generation grounded in real dataset statistics and Groq AI insights."""
import csv
import io
from datetime import datetime, timezone

import pandas as pd
from fpdf import FPDF


def _safe_text(text: object) -> str:
    """Normalize text for standard PDF core fonts (Latin-1 safe)."""
    s = str(text or "")
    replacements = {
        "\u2014": " - ",
        "\u2013": "-",
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2022": "*",
        "\u2192": "->",
        "\u2264": "<=",
        "\u2265": ">=",
        "\u00a0": " ",
    }
    for bad, good in replacements.items():
        s = s.replace(bad, good)
    return s.encode("latin-1", errors="replace").decode("latin-1")


class HRReportPDF(FPDF):
    def __init__(self, dataset_name: str):
        super().__init__()
        self.dataset_name = _safe_text(dataset_name)
        self.set_auto_page_break(auto=True, margin=16)

    def header(self):
        if self.page_no() == 1:
            return
        self.set_x(self.l_margin)
        self.set_font("Helvetica", "I", 8)
        self.set_text_color(110, 118, 130)
        self.cell(145, 6, f"HR Attrition Insight Generator  |  Dataset: {self.dataset_name}", align="L")
        self.cell(45, 6, f"Page {self.page_no()}", align="R", new_x="LMARGIN", new_y="NEXT")
        self.set_draw_color(225, 229, 235)
        self.line(10, 16, 200, 16)
        self.ln(3)

    def footer(self):
        self.set_y(-12)
        self.set_x(self.l_margin)
        self.set_font("Helvetica", "I", 7.5)
        self.set_text_color(130, 138, 150)
        self.cell(
            self.epw,
            6,
            "Responsible AI Notice: Statistical associations only. Correlation does not prove causation. Aggregate-only AI analysis.",
            align="C",
        )


def _section_heading(pdf: HRReportPDF, title: str) -> None:
    pdf.set_x(pdf.l_margin)
    pdf.ln(3)
    pdf.set_font("Helvetica", "B", 12)
    pdf.set_text_color(30, 41, 59)
    pdf.cell(pdf.epw, 8, _safe_text(title), new_x="LMARGIN", new_y="NEXT")
    pdf.set_draw_color(79, 70, 229)
    pdf.set_line_width(0.5)
    pdf.line(10, pdf.get_y(), 62, pdf.get_y())
    pdf.set_line_width(0.2)
    pdf.ln(3)


def _write_para(pdf: HRReportPDF, h: float, text: str) -> None:
    pdf.set_x(pdf.l_margin)
    pdf.multi_cell(pdf.epw, h, _safe_text(text), new_x="LMARGIN", new_y="NEXT")


def build_pdf_report(
    dataset: dict,
    analytics: dict,
    ai_report: dict | None,
    analyst_name: str,
) -> bytes:
    pdf = HRReportPDF(dataset["name"])
    pdf.add_page()

    # Hero Header Banner
    pdf.set_fill_color(30, 41, 59)
    pdf.rect(10, 10, 190, 28, style="F")
    pdf.set_xy(15, 14)
    pdf.set_font("Helvetica", "B", 16)
    pdf.set_text_color(255, 255, 255)
    pdf.cell(0, 8, "HR Attrition Insight Report", new_x="LMARGIN", new_y="NEXT")
    pdf.set_x(15)
    pdf.set_font("Helvetica", "", 9.5)
    pdf.set_text_color(203, 213, 225)
    generated = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    pdf.cell(
        0,
        6,
        _safe_text(f"Dataset: {dataset['name']} ({dataset['filename']})  |  Analyst: {analyst_name}  |  Generated: {generated}"),
        new_x="LMARGIN",
        new_y="NEXT",
    )
    pdf.set_y(43)

    # KPI Summary Grid
    o = analytics["overall"]
    _section_heading(pdf, "1. Executive Workforce Summary")
    kpis = [
        ("Total Employees", f"{o['employees']}"),
        ("Employees Left", f"{o['left']}"),
        ("Attrition Rate", f"{o['attrition_rate_pct']}%"),
        ("Avg Monthly Income", f"${o['avg_monthly_income']:,}"),
        ("Avg Tenure", f"{o['avg_years_at_company']} yrs"),
        ("Overtime Share", f"{o['overtime_pct']}%"),
    ]
    col_w = 61
    gap = 3.5
    start_x = 10
    for idx, (label, val) in enumerate(kpis):
        row = idx // 3
        col = idx % 3
        x = start_x + col * (col_w + gap)
        y = pdf.get_y() + (row * 18 if col == 0 and row > 0 else 0)
        if col == 0 and row > 0:
            pdf.set_y(y)
        curr_y = pdf.get_y()
        pdf.set_fill_color(248, 250, 252)
        pdf.set_draw_color(226, 232, 240)
        pdf.rect(x, curr_y, col_w, 15, style="DF")
        pdf.set_xy(x + 3, curr_y + 2)
        pdf.set_font("Helvetica", "", 8)
        pdf.set_text_color(100, 116, 139)
        pdf.cell(col_w - 6, 4, _safe_text(label))
        pdf.set_xy(x + 3, curr_y + 7)
        pdf.set_font("Helvetica", "B", 11)
        pdf.set_text_color(15, 23, 42)
        pdf.cell(col_w - 6, 6, _safe_text(val))
        if col == 2:
            pdf.set_y(curr_y + 18)
    pdf.ln(2)

    # Department Breakdown Table
    _section_heading(pdf, "2. Department Attrition Breakdown")
    headers = ["Department", "Headcount", "Left", "Attrition %", "Avg Income", "Avg Tenure", "Sample"]
    widths = [40, 24, 18, 24, 28, 26, 30]
    pdf.set_fill_color(79, 70, 229)
    pdf.set_text_color(255, 255, 255)
    pdf.set_font("Helvetica", "B", 8.5)
    for h, w in zip(headers, widths):
        pdf.cell(w, 7, h, border=1, fill=True, align="C")
    pdf.ln()

    pdf.set_font("Helvetica", "", 8.5)
    for i, row in enumerate(analytics["by_department"]):
        fill = i % 2 == 1
        pdf.set_fill_color(248, 250, 252) if fill else pdf.set_fill_color(255, 255, 255)
        pdf.set_text_color(30, 41, 59)
        sample_flag = "Low (<5)" if row["low_sample"] else "Reliable"
        vals = [
            _safe_text(row["group"]),
            str(row["employees"]),
            str(row["left"]),
            f"{row['attrition_rate_pct']}%",
            f"${int(row['avg_income']):,}",
            f"{row['avg_tenure']} yrs",
            sample_flag,
        ]
        for idx_c, (v, w) in enumerate(zip(vals, widths)):
            align = "L" if idx_c == 0 else "C"
            pdf.cell(w, 6.5, v, border=1, fill=True, align=align)
        pdf.ln()

    # Overtime & Job Satisfaction
    _section_heading(pdf, "3. Overtime & Job Satisfaction Breakdown")
    pdf.set_font("Helvetica", "B", 9)
    pdf.set_text_color(51, 65, 85)
    pdf.cell(0, 6, "By Overtime Status", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Helvetica", "", 8.5)
    for row in analytics["by_overtime"]:
        pdf.cell(
            0,
            5.5,
            _safe_text(
                f"  - Overtime = {row['group']}: {row['employees']} employees, {row['left']} left "
                f"({row['attrition_rate_pct']}% attrition), avg income ${int(row['avg_income']):,}"
            ),
            new_x="LMARGIN",
            new_y="NEXT",
        )
    pdf.ln(2)
    pdf.set_font("Helvetica", "B", 9)
    pdf.cell(0, 6, "By Job Satisfaction (1 = Low, 4 = High)", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Helvetica", "", 8.5)
    for row in analytics["by_job_satisfaction"]:
        pdf.cell(
            0,
            5.5,
            _safe_text(
                f"  - {row.get('label', row['group'])}: {row['employees']} employees, {row['left']} left "
                f"({row['attrition_rate_pct']}% attrition)"
            ),
            new_x="LMARGIN",
            new_y="NEXT",
        )

    # AI Briefing & Recommendations
    _section_heading(pdf, "4. Groq AI Leadership Briefing & Retention Plan")
    if ai_report:
        badge = (
            "VERIFIED: All quoted numbers match computed pandas tables."
            if ai_report.get("verified")
            else "REVIEW NOTICE: Unverified figures detected: " + ", ".join(ai_report.get("unsupported_figures", []))
        )
        pdf.set_font("Helvetica", "I", 8.5)
        pdf.set_text_color(22, 101, 52) if ai_report.get("verified") else pdf.set_text_color(180, 83, 9)
        pdf.cell(
            0,
            6,
            _safe_text(f"Model: {ai_report['model_used']} (Prompt {ai_report['prompt_version']})  |  {badge}"),
            new_x="LMARGIN",
            new_y="NEXT",
        )
        pdf.ln(1)
        pdf.set_font("Helvetica", "", 9.5)
        pdf.set_text_color(30, 41, 59)
        _write_para(pdf, 5.5, ai_report["briefing"])
        pdf.ln(2)

        pdf.set_x(pdf.l_margin)
        pdf.set_font("Helvetica", "B", 9.5)
        pdf.cell(pdf.epw, 6, "Top 3 Statistical Risk Factors", new_x="LMARGIN", new_y="NEXT")
        pdf.set_font("Helvetica", "", 9)
        for i, rf in enumerate(ai_report.get("risk_factors", []), 1):
            _write_para(pdf, 5.2, f"{i}. {rf['factor']} -- {rf['figure']}")
        pdf.ln(2)

        pdf.set_x(pdf.l_margin)
        pdf.set_font("Helvetica", "B", 9.5)
        pdf.cell(pdf.epw, 6, "Recommended Retention Actions", new_x="LMARGIN", new_y="NEXT")
        pdf.set_font("Helvetica", "", 9)
        for i, act in enumerate(ai_report.get("actions", []), 1):
            pdf.set_font("Helvetica", "B", 9)
            _write_para(pdf, 5.2, f"{i}. {act['action']} (Target: {act['target_group']})")
            pdf.set_font("Helvetica", "", 8.5)
            _write_para(pdf, 5.0, f"   Rationale: {act['reason']}")
            pdf.ln(1)
    else:
        pdf.set_font("Helvetica", "I", 9)
        pdf.set_text_color(100, 116, 139)
        _write_para(
            pdf,
            5.5,
            "No Groq AI briefing has been generated for this dataset yet. Generate an AI briefing in the AI Insights tab to include executive narratives and retention actions.",
        )

    output = pdf.output()
    return bytes(output)


def build_summary_csv(dataset: dict, analytics: dict, ai_report: dict | None) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf)

    writer.writerow(["SECTION", "GROUP_OR_METRIC", "EMPLOYEES", "LEFT", "STAYED", "ATTRITION_RATE_PCT", "AVG_INCOME", "NOTES"])
    o = analytics["overall"]
    writer.writerow([
        "OVERALL",
        dataset["name"],
        o["employees"],
        o["left"],
        o["stayed"],
        o["attrition_rate_pct"],
        o["avg_monthly_income"],
        f"Avg tenure: {o['avg_years_at_company']} yrs; Overtime share: {o['overtime_pct']}%",
    ])

    for r in analytics["by_department"]:
        writer.writerow([
            "DEPARTMENT",
            r["group"],
            r["employees"],
            r["left"],
            r["stayed"],
            r["attrition_rate_pct"],
            r["avg_income"],
            "low_sample (<5)" if r["low_sample"] else "reliable",
        ])

    for r in analytics["by_overtime"]:
        writer.writerow([
            "OVERTIME",
            r["group"],
            r["employees"],
            r["left"],
            r["stayed"],
            r["attrition_rate_pct"],
            r["avg_income"],
            "low_sample (<5)" if r["low_sample"] else "reliable",
        ])

    for r in analytics["by_job_satisfaction"]:
        writer.writerow([
            "JOB_SATISFACTION",
            r.get("label", r["group"]),
            r["employees"],
            r["left"],
            r["stayed"],
            r["attrition_rate_pct"],
            "",
            "low_sample (<5)" if r["low_sample"] else "reliable",
        ])

    for r in analytics["by_tenure"]:
        writer.writerow([
            "TENURE_BAND",
            r["group"],
            r["employees"],
            r["left"],
            r["stayed"],
            r["attrition_rate_pct"],
            r["avg_income"],
            "",
        ])

    for r in analytics["by_income"]:
        writer.writerow([
            "INCOME_BAND",
            r["group"],
            r["employees"],
            r["left"],
            r["stayed"],
            r["attrition_rate_pct"],
            r["avg_income"],
            "",
        ])

    if ai_report:
        writer.writerow([])
        writer.writerow(["AI_SECTION", "ITEM", "TARGET_OR_FIGURE", "DETAILS"])
        writer.writerow(["AI_BRIEFING", ai_report["model_used"], f"Verified={ai_report['verified']}", ai_report["briefing"]])
        for i, rf in enumerate(ai_report.get("risk_factors", []), 1):
            writer.writerow(["AI_RISK_FACTOR", f"Risk #{i}: {rf['factor']}", rf["figure"], ""])
        for i, act in enumerate(ai_report.get("actions", []), 1):
            writer.writerow(["AI_RETENTION_ACTION", f"Action #{i}: {act['action']}", act["target_group"], act["reason"]])

    return buf.getvalue().encode("utf-8")


def build_employees_csv(df: pd.DataFrame) -> bytes:
    export_df = df.drop(columns=["left"], errors="ignore")
    return export_df.to_csv(index=False).encode("utf-8")


def build_txt_briefing(dataset: dict, ai_report: dict) -> bytes:
    text = (
        f"HR ATTRITION BRIEFING - {dataset['name']}\n"
        + "=" * 50
        + f"\nModel: {ai_report['model_used']} | Prompt: {ai_report['prompt_version']} | Verified: {ai_report['verified']}\n\n"
        + ai_report["briefing"]
        + "\n\nTOP 3 RISK FACTORS\n"
        + "\n".join(
            f"{i}. {f['factor']} ({f['figure']})"
            for i, f in enumerate(ai_report.get("risk_factors", []), 1)
        )
        + "\n\nRETENTION ACTIONS\n"
        + "\n".join(
            f"{i}. {a['action']} [Target: {a['target_group']}] - {a['reason']}"
            for i, a in enumerate(ai_report.get("actions", []), 1)
        )
        + "\n\nNote: Correlation does not prove cause. Aggregate-only AI analysis.\n"
    )
    return text.encode("utf-8")
