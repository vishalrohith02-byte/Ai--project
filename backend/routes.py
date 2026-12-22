"""FastAPI API routes for Auth, Datasets, Analytics, Groq AI, and Reports."""
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile, status
from pydantic import BaseModel, Field

import analysis
import llm
from backend import auth, database, reports

ROOT = Path(__file__).resolve().parent.parent
SAMPLE_CSV = ROOT / "data" / "employee_attrition.csv"

router = APIRouter(prefix="/api")


# ---------- Request Schemas ----------
class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=4, max_length=120)
    password: str = Field(..., min_length=6, max_length=128)
    role: str = Field(default="HR Analyst", max_length=60)


class LoginRequest(BaseModel):
    email: str
    password: str


class SettingsUpdateRequest(BaseModel):
    full_name: str | None = None
    role: str | None = None
    groq_api_key: str | None = None
    clear_api_key: bool = False
    preferred_model: str | None = None
    prompt_version: str | None = None


class AnalyzeRequest(BaseModel):
    model: str | None = None
    prompt_version: str | None = None
    mode: str = "groq"


class ChatRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=1000)
    model: str | None = None
    mode: str = "groq"


# ---------- Helpers ----------
def seed_sample_for_user(user_id: int) -> dict:
    raw = analysis.load_csv(SAMPLE_CSV)
    df, notes = analysis.validate_and_clean(raw)
    risk_scores, _ = analysis.compute_employee_risk_scores(df)
    return database.save_dataset(
        user_id=user_id,
        name="Sample Employee Attrition Dataset",
        filename="employee_attrition.csv",
        source_type="sample",
        df=df,
        risk_scores=risk_scores.tolist(),
        cleaning_notes=notes,
    )


def ensure_demo_user() -> None:
    demo_email = "demo@hrpulse.ai"
    existing = database.get_user_by_email(demo_email)
    if not existing:
        user = database.create_user(
            full_name="Alex Morgan",
            email=demo_email,
            password_hash=auth.hash_password("DemoPass123!"),
            role="Senior HR People Analyst",
        )
        seed_sample_for_user(user["id"])


def _require_dataset_df(dataset_id: int, user_id: int):
    ds = database.get_dataset(dataset_id, user_id)
    if not ds:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found.")
    df = database.load_dataset_df(dataset_id, user_id)
    if df is None or df.empty:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dataset has no employee rows.")
    return ds, df


def _resolve_groq_key(user: dict) -> str | None:
    user_key = (user.get("groq_api_key") or "").strip()
    return user_key or llm.get_api_key()


# ---------- Health ----------
@router.get("/health")
def health_check():
    return {
        "status": "ok",
        "default_model": llm.MODEL,
        "prompt_version": llm.PROMPT_VERSION,
        "available_models": llm.AVAILABLE_MODELS,
    }


# ---------- Auth ----------
@router.post("/auth/register", status_code=status.HTTP_201_CREATED)
def register(req: RegisterRequest):
    if "@" not in req.email or "." not in req.email:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    if database.get_user_by_email(req.email):
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    pw_hash = auth.hash_password(req.password)
    user = database.create_user(
        full_name=req.full_name,
        email=req.email,
        password_hash=pw_hash,
        role=req.role,
    )
    seed_sample_for_user(user["id"])
    token = auth.create_access_token(user["id"], user["email"])
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": auth.sanitize_user(user),
    }


@router.post("/auth/login")
def login(req: LoginRequest):
    user = database.get_user_by_email(req.email)
    if not user or not auth.verify_password(req.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    if not database.list_datasets(user["id"]):
        seed_sample_for_user(user["id"])
    token = auth.create_access_token(user["id"], user["email"])
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": auth.sanitize_user(user),
    }


@router.get("/auth/me")
def get_me(current_user: dict = Depends(auth.get_current_user)):
    return {
        "user": auth.sanitize_user(current_user),
        "available_models": llm.AVAILABLE_MODELS,
    }


@router.put("/auth/settings")
def update_settings(
    req: SettingsUpdateRequest,
    current_user: dict = Depends(auth.get_current_user),
):
    key_update = "" if req.clear_api_key else req.groq_api_key
    updated = database.update_user_settings(
        user_id=current_user["id"],
        full_name=req.full_name,
        role=req.role,
        groq_api_key=key_update,
        preferred_model=req.preferred_model,
        prompt_version=req.prompt_version,
    )
    return {
        "user": auth.sanitize_user(updated),
        "message": "Settings saved successfully.",
    }


# ---------- Datasets ----------
@router.get("/datasets/template")
def download_csv_template():
    csv_text = (
        "emp_id,department,years_at_company,monthly_income,overtime,job_satisfaction,attrition\n"
        "E1001,Sales,2.5,48000,Yes,2,Yes\n"
        "E1002,Engineering,5.0,82000,No,4,No\n"
        "E1003,Support,1.2,41000,Yes,1,Yes\n"
        "E1004,Operations,4.3,59000,No,3,No\n"
        "E1005,Finance,6.1,71000,No,4,No\n"
    )
    return Response(
        content=csv_text.encode("utf-8"),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="employee_attrition_template.csv"'},
    )


@router.get("/datasets")
def list_user_datasets(current_user: dict = Depends(auth.get_current_user)):
    return {"datasets": database.list_datasets(current_user["id"])}


@router.post("/datasets/sample", status_code=status.HTTP_201_CREATED)
def load_sample_dataset(current_user: dict = Depends(auth.get_current_user)):
    ds = seed_sample_for_user(current_user["id"])
    return {"dataset": ds}


@router.post("/datasets/upload", status_code=status.HTTP_201_CREATED)
async def upload_dataset(
    file: UploadFile = File(...),
    name: str | None = Form(default=None),
    current_user: dict = Depends(auth.get_current_user),
):
    filename = file.filename or "uploaded.csv"
    content = await file.read()
    try:
        raw_df = analysis.load_dataset_bytes(content, filename)
        clean_df, notes = analysis.validate_and_clean(raw_df)
    except analysis.DataError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    risk_scores, _ = analysis.compute_employee_risk_scores(clean_df)
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else "csv"
    source_type = "excel" if ext in ("xlsx", "xls") else "csv"
    dataset_name = (name or "").strip() or Path(filename).stem.replace("_", " ").title()

    ds = database.save_dataset(
        user_id=current_user["id"],
        name=dataset_name,
        filename=filename,
        source_type=source_type,
        df=clean_df,
        risk_scores=risk_scores.tolist(),
        cleaning_notes=notes,
    )
    return {"dataset": ds, "notes": notes}


@router.delete("/datasets/{dataset_id}")
def delete_user_dataset(dataset_id: int, current_user: dict = Depends(auth.get_current_user)):
    deleted = database.delete_dataset(dataset_id, current_user["id"])
    if not deleted:
        raise HTTPException(status_code=404, detail="Dataset not found.")
    return {"deleted": True, "id": dataset_id}


@router.get("/datasets/{dataset_id}/employees")
def get_dataset_employees(
    dataset_id: int,
    search: str = Query(default=""),
    department: str = Query(default="all"),
    overtime: str = Query(default="all"),
    attrition: str = Query(default="all"),
    sort_by: str = Query(default="id"),
    sort_dir: str = Query(default="asc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=5, le=200),
    current_user: dict = Depends(auth.get_current_user),
):
    res = database.query_employees(
        dataset_id=dataset_id,
        user_id=current_user["id"],
        search=search,
        department=department,
        overtime=overtime,
        attrition=attrition,
        sort_by=sort_by,
        sort_dir=sort_dir,
        page=page,
        page_size=page_size,
    )
    if res is None:
        raise HTTPException(status_code=404, detail="Dataset not found.")
    return res


# ---------- Analytics ----------
@router.get("/analytics/{dataset_id}")
def get_dataset_analytics(dataset_id: int, current_user: dict = Depends(auth.get_current_user)):
    ds, df = _require_dataset_df(dataset_id, current_user["id"])
    summary = analysis.compute_summary(df)
    extended = analysis.compute_extended_analytics(df)
    payload_json = analysis.build_payload(summary)
    latest_report = database.get_latest_ai_report(dataset_id, current_user["id"])

    return {
        "dataset": ds,
        "analytics": extended,
        "ai_payload_preview": payload_json,
        "latest_report": latest_report,
    }


# ---------- Groq AI ----------
@router.post("/ai/{dataset_id}/analyze")
def analyze_with_groq(
    dataset_id: int,
    req: AnalyzeRequest,
    current_user: dict = Depends(auth.get_current_user),
):
    _, df = _require_dataset_df(dataset_id, current_user["id"])
    summary = analysis.compute_summary(df)
    payload_json = analysis.build_payload(summary)
    allowed = analysis.allowed_numbers(summary)

    api_key = _resolve_groq_key(current_user)
    model = req.model or current_user.get("preferred_model") or llm.MODEL
    prompt_version = req.prompt_version or current_user.get("prompt_version") or llm.PROMPT_VERSION

    if req.mode == "statistical":
        briefing_data, actions = analysis.generate_statistical_report(summary)
        model_used = "statistical-engine (offline)"
        pv_used = "pandas-v1"
    else:
        try:
            briefing_data = llm.generate_briefing(
                payload_json,
                api_key=api_key,
                model=model,
                prompt_version=prompt_version,
            )
            actions = llm.generate_actions(
                payload_json,
                briefing_data["risk_factors"],
                api_key=api_key,
                model=model,
            )
            model_used = model
            pv_used = prompt_version
        except llm.LLMError as exc:
            code = 400 if "GROQ_API_KEY" in str(exc) else 502
            raise HTTPException(status_code=code, detail=str(exc))

    all_text = (
        briefing_data["briefing"]
        + " "
        + " ".join(f["figure"] + " " + f["factor"] for f in briefing_data["risk_factors"])
        + " "
        + " ".join(a["reason"] for a in actions)
    )
    bad_figures = analysis.unsupported_figures(all_text, allowed)

    report = database.save_ai_report(
        dataset_id=dataset_id,
        user_id=current_user["id"],
        model_used=model_used,
        prompt_version=pv_used,
        briefing=briefing_data["briefing"],
        risk_factors=briefing_data["risk_factors"],
        actions=actions,
        unsupported_figures=bad_figures,
    )
    return {"report": report}


@router.get("/ai/{dataset_id}/reports")
def get_ai_reports(dataset_id: int, current_user: dict = Depends(auth.get_current_user)):
    _require_dataset_df(dataset_id, current_user["id"])
    return {"reports": database.list_ai_reports(dataset_id, current_user["id"])}


@router.get("/ai/{dataset_id}/chat")
def get_ai_chat_history(dataset_id: int, current_user: dict = Depends(auth.get_current_user)):
    _require_dataset_df(dataset_id, current_user["id"])
    return {"messages": database.get_chat_history(dataset_id, current_user["id"])}


@router.post("/ai/{dataset_id}/chat")
def chat_with_groq(
    dataset_id: int,
    req: ChatRequest,
    current_user: dict = Depends(auth.get_current_user),
):
    _, df = _require_dataset_df(dataset_id, current_user["id"])
    summary = analysis.compute_summary(df)
    payload_json = analysis.build_payload(summary)
    allowed = analysis.allowed_numbers(summary)

    api_key = _resolve_groq_key(current_user)
    model = req.model or current_user.get("preferred_model") or llm.MODEL
    history = database.get_chat_history(dataset_id, current_user["id"])

    if req.mode == "statistical":
        answer = analysis.answer_statistical_question(summary, req.question)
    else:
        try:
            answer = llm.ask_hr_question(
                payload_json=payload_json,
                question=req.question,
                history=history,
                api_key=api_key,
                model=model,
            )
        except llm.LLMError as exc:
            code = 400 if "GROQ_API_KEY" in str(exc) else 502
            raise HTTPException(status_code=code, detail=str(exc))

    user_msg = database.add_chat_message(dataset_id, current_user["id"], "user", req.question.strip())
    assistant_msg = database.add_chat_message(dataset_id, current_user["id"], "assistant", answer.strip())
    bad = analysis.unsupported_figures(answer, allowed)
    return {
        "user_message": user_msg,
        "assistant_message": assistant_msg,
        "unsupported_figures": bad,
        "verified": len(bad) == 0,
        "mode_used": "statistical" if req.mode == "statistical" else "groq",
    }


@router.delete("/ai/{dataset_id}/chat")
def clear_ai_chat(dataset_id: int, current_user: dict = Depends(auth.get_current_user)):
    _require_dataset_df(dataset_id, current_user["id"])
    database.clear_chat_history(dataset_id, current_user["id"])
    return {"cleared": True}


# ---------- Reports & Exports ----------
@router.get("/reports/{dataset_id}/pdf")
def download_pdf_report(dataset_id: int, current_user: dict = Depends(auth.get_current_user)):
    ds, df = _require_dataset_df(dataset_id, current_user["id"])
    analytics = analysis.compute_extended_analytics(df)
    ai_report = database.get_latest_ai_report(dataset_id, current_user["id"])
    pdf_bytes = reports.build_pdf_report(
        dataset=ds,
        analytics=analytics,
        ai_report=ai_report,
        analyst_name=current_user["full_name"],
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="HR_Attrition_Report_{dataset_id}.pdf"'},
    )


@router.get("/reports/{dataset_id}/csv")
def download_summary_csv(dataset_id: int, current_user: dict = Depends(auth.get_current_user)):
    ds, df = _require_dataset_df(dataset_id, current_user["id"])
    analytics = analysis.compute_extended_analytics(df)
    ai_report = database.get_latest_ai_report(dataset_id, current_user["id"])
    csv_bytes = reports.build_summary_csv(ds, analytics, ai_report)
    return Response(
        content=csv_bytes,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="HR_Attrition_Summary_{dataset_id}.csv"'},
    )


@router.get("/reports/{dataset_id}/employees-csv")
def download_employees_csv(dataset_id: int, current_user: dict = Depends(auth.get_current_user)):
    _, df = _require_dataset_df(dataset_id, current_user["id"])
    csv_bytes = reports.build_employees_csv(df)
    return Response(
        content=csv_bytes,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="HR_Employees_Risk_{dataset_id}.csv"'},
    )


@router.get("/reports/{dataset_id}/txt")
def download_txt_briefing(dataset_id: int, current_user: dict = Depends(auth.get_current_user)):
    ds, _ = _require_dataset_df(dataset_id, current_user["id"])
    ai_report = database.get_latest_ai_report(dataset_id, current_user["id"])
    if not ai_report:
        raise HTTPException(status_code=404, detail="No AI briefing generated yet for this dataset.")
    txt_bytes = reports.build_txt_briefing(ds, ai_report)
    return Response(
        content=txt_bytes,
        media_type="text/plain; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="HR_Briefing_{dataset_id}.txt"'},
    )
