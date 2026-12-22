"""Comprehensive backend & API integration tests for HR Attrition Insight Generator."""
import io
import json
import os
import sys
from pathlib import Path

import pandas as pd
import pytest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import llm  # noqa: E402


@pytest.fixture()
def client(tmp_path, monkeypatch):
    db_file = tmp_path / "test_hr.db"
    monkeypatch.setenv("HR_DB_PATH", str(db_file))
    monkeypatch.setenv("AUTH_SECRET", "test_secret_for_pytest_only")

    from server import create_app

    app = create_app()
    with TestClient(app) as tc:
        yield tc


def test_spa_and_health(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert len(data["available_models"]) >= 2

    root_res = client.get("/")
    assert root_res.status_code == 200
    assert "HR Pulse AI" in root_res.text


def test_demo_login_and_register_flow(client):
    # Demo user seeded automatically
    demo_res = client.post(
        "/api/auth/login",
        json={"email": "demo@hrpulse.ai", "password": "DemoPass123!"},
    )
    assert demo_res.status_code == 200
    assert demo_res.json()["user"]["email"] == "demo@hrpulse.ai"

    # Invalid password rejected
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "demo@hrpulse.ai", "password": "wrong"},
    )
    assert bad_login.status_code == 401

    # Register new user
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Priya Nair",
            "email": "priya@company.com",
            "password": "Password123!",
            "role": "HR Director",
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Duplicate email rejected
    dup = client.post(
        "/api/auth/register",
        json={
            "full_name": "Priya Nair",
            "email": "priya@company.com",
            "password": "Password123!",
        },
    )
    assert dup.status_code == 409

    # Profile & settings masking
    upd = client.put(
        "/api/auth/settings",
        headers=headers,
        json={"groq_api_key": "gsk_example_masked_12345", "preferred_model": "llama-3.1-8b-instant"},
    )
    assert upd.status_code == 200
    u = upd.json()["user"]
    assert u["has_user_api_key"] is True
    assert u["preferred_model"] == "llama-3.1-8b-instant"
    assert "12345" not in u["groq_api_key_masked"] or "..." in u["groq_api_key_masked"]


def test_csv_excel_upload_analytics_and_employees(client):
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Analyst One",
            "email": "analyst1@company.com",
            "password": "Password123!",
        },
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    # Initial sample dataset is auto-loaded (210 rows)
    ds_list = client.get("/api/datasets", headers=headers).json()["datasets"]
    assert len(ds_list) == 1
    sample_id = ds_list[0]["id"]
    assert ds_list[0]["row_count"] == 210

    # Real analytics verification
    analytics_res = client.get(f"/api/analytics/{sample_id}", headers=headers)
    assert analytics_res.status_code == 200
    body = analytics_res.json()
    assert body["analytics"]["overall"]["employees"] == 210
    assert "emp_id" not in body["ai_payload_preview"]
    depts = {d["group"]: d for d in body["analytics"]["by_department"]}
    assert depts["Legal"]["attrition_rate_pct"] == 0.0
    assert depts["Admin"]["low_sample"] is True
    assert len(body["analytics"]["feature_drivers"]) > 0

    # Paginated & filtered employee query
    emp_res = client.get(
        f"/api/datasets/{sample_id}/employees?department=Sales&page=1&page_size=10",
        headers=headers,
    )
    assert emp_res.status_code == 200
    assert emp_res.json()["total"] == 45
    assert len(emp_res.json()["items"]) == 10

    # Upload an Excel (.xlsx) file
    sample_df = pd.read_csv(ROOT / "data" / "employee_attrition.csv").head(30)
    xlsx_buf = io.BytesIO()
    sample_df.to_excel(xlsx_buf, index=False, engine="openpyxl")
    xlsx_buf.seek(0)

    up_xlsx = client.post(
        "/api/datasets/upload",
        headers=headers,
        files={"file": ("subset_team.xlsx", xlsx_buf.getvalue(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
        data={"name": "Subset Team Excel"},
    )
    assert up_xlsx.status_code == 201
    xlsx_ds = up_xlsx.json()["dataset"]
    assert xlsx_ds["source_type"] == "excel"
    assert xlsx_ds["row_count"] == 30

    # Invalid CSV upload gives clear 400 error
    bad_up = client.post(
        "/api/datasets/upload",
        headers=headers,
        files={"file": ("bad.csv", b"col1,col2\n1,2\n", "text/csv")},
    )
    assert bad_up.status_code == 400
    assert "missing required column" in bad_up.json()["detail"]

    # Delete uploaded dataset
    del_res = client.delete(f"/api/datasets/{xlsx_ds['id']}", headers=headers)
    assert del_res.status_code == 200


def test_ai_analysis_chat_and_pdf_csv_exports(client, monkeypatch):
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "HR Lead",
            "email": "hrlead@company.com",
            "password": "Password123!",
        },
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    sample_id = client.get("/api/datasets", headers=headers).json()["datasets"][0]["id"]

    # Without API key -> clear 400 error for groq mode
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    monkeypatch.setattr(llm, "get_api_key", lambda: None)
    no_key_res = client.post(f"/api/ai/{sample_id}/analyze", headers=headers, json={})
    assert no_key_res.status_code == 400
    assert "GROQ_API_KEY" in no_key_res.json()["detail"]

    # Offline statistical summary mode works without API key and passes verification
    stat_res = client.post(f"/api/ai/{sample_id}/analyze", headers=headers, json={"mode": "statistical"})
    assert stat_res.status_code == 200
    stat_rep = stat_res.json()["report"]
    assert stat_rep["model_used"] == "statistical-engine (offline)"
    assert stat_rep["verified"] is True
    assert len(stat_rep["risk_factors"]) == 3
    assert len(stat_rep["actions"]) == 3

    # Mock Groq responses using real numbers from sample dataset
    analytics = client.get(f"/api/analytics/{sample_id}", headers=headers).json()["analytics"]
    overall_rate = analytics["overall"]["attrition_rate_pct"]
    total_emp = analytics["overall"]["employees"]
    total_left = analytics["overall"]["left"]
    sales_row = next(d for d in analytics["by_department"] if d["group"] == "Sales")

    briefing_json = json.dumps({
        "briefing": (
            f"Across {total_emp} employees, {total_left} departed ({overall_rate}% overall attrition). "
            f"Sales shows {sales_row['attrition_rate_pct']}% attrition ({sales_row['left']} of {sales_row['employees']}). "
            "These patterns reflect statistical associations and correlation does not prove cause."
        ),
        "risk_factors": [
            {"factor": "Sales department turnover", "figure": f"Sales: {sales_row['attrition_rate_pct']}%"},
            {"factor": "Overall departure count", "figure": f"Total left: {total_left}"},
            {"factor": "Company-wide rate", "figure": f"Overall: {overall_rate}%"},
        ],
    })
    actions_json = json.dumps({
        "actions": [
            {
                "action": "Review Sales workload and incentives",
                "target_group": "Sales",
                "reason": f"Sales attrition rate is {sales_row['attrition_rate_pct']}%.",
            },
            {
                "action": "Audit overtime allocation",
                "target_group": "Yes",
                "reason": f"Overall company attrition stands at {overall_rate}%.",
            },
            {
                "action": "Conduct retention pulse check-ins",
                "target_group": "1",
                "reason": f"Total departures reached {total_left} out of {total_emp} employees.",
            },
        ]
    })

    responses = iter([briefing_json, actions_json, f"Sales has {sales_row['attrition_rate_pct']}% attrition across {sales_row['employees']} employees. Correlation does not prove cause."])

    def fake_chat(*args, **kwargs):
        return next(responses)

    monkeypatch.setattr(llm, "_chat", fake_chat)

    ai_res = client.post(f"/api/ai/{sample_id}/analyze", headers=headers, json={})
    assert ai_res.status_code == 200
    report = ai_res.json()["report"]
    assert report["verified"] is True
    assert len(report["risk_factors"]) == 3
    assert len(report["actions"]) == 3

    # Chat Q&A
    chat_res = client.post(
        f"/api/ai/{sample_id}/chat",
        headers=headers,
        json={"question": "How is Sales performing?"},
    )
    assert chat_res.status_code == 200
    assert chat_res.json()["verified"] is True
    hist_res = client.get(f"/api/ai/{sample_id}/chat", headers=headers)
    assert len(hist_res.json()["messages"]) == 2

    # Downloads: PDF, Summary CSV, Employees CSV, TXT
    pdf_res = client.get(f"/api/reports/{sample_id}/pdf", headers=headers)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content.startswith(b"%PDF-")

    csv_res = client.get(f"/api/reports/{sample_id}/csv", headers=headers)
    assert csv_res.status_code == 200
    assert "DEPARTMENT,Sales" in csv_res.text

    emp_csv_res = client.get(f"/api/reports/{sample_id}/employees-csv", headers=headers)
    assert emp_csv_res.status_code == 200
    assert "risk_score" in emp_csv_res.text

    txt_res = client.get(f"/api/reports/{sample_id}/txt", headers=headers)
    assert txt_res.status_code == 200
    assert "HR ATTRITION BRIEFING" in txt_res.text
