"""SQLite database integration for users, datasets, employees, AI reports, and chat history."""
import json
import os
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = ROOT / "hr_analytics.db"


def get_db_path() -> Path:
    env_path = os.getenv("HR_DB_PATH")
    return Path(env_path) if env_path else DEFAULT_DB_PATH


def utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")


@contextmanager
def get_conn():
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    with get_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS app_config (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                role TEXT NOT NULL DEFAULT 'HR Analyst',
                password_hash TEXT NOT NULL,
                groq_api_key TEXT DEFAULT '',
                preferred_model TEXT NOT NULL DEFAULT 'llama-3.3-70b-versatile',
                prompt_version TEXT NOT NULL DEFAULT 'v2',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS datasets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                filename TEXT NOT NULL,
                source_type TEXT NOT NULL,
                row_count INTEGER NOT NULL,
                left_count INTEGER NOT NULL,
                department_count INTEGER NOT NULL,
                attrition_rate_pct REAL NOT NULL,
                cleaning_notes TEXT NOT NULL DEFAULT '[]',
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS employees (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                dataset_id INTEGER NOT NULL,
                emp_id TEXT NOT NULL,
                department TEXT NOT NULL,
                years_at_company REAL NOT NULL,
                monthly_income REAL NOT NULL,
                overtime TEXT NOT NULL,
                job_satisfaction INTEGER NOT NULL,
                attrition TEXT NOT NULL,
                left_flag INTEGER NOT NULL,
                risk_score REAL NOT NULL DEFAULT 0.0,
                FOREIGN KEY (dataset_id) REFERENCES datasets(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_employees_dataset ON employees(dataset_id);
            CREATE INDEX IF NOT EXISTS idx_employees_dept ON employees(dataset_id, department);

            CREATE TABLE IF NOT EXISTS ai_reports (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                dataset_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                model_used TEXT NOT NULL,
                prompt_version TEXT NOT NULL,
                briefing TEXT NOT NULL,
                risk_factors_json TEXT NOT NULL,
                actions_json TEXT NOT NULL,
                unsupported_figures_json TEXT NOT NULL DEFAULT '[]',
                verified INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL,
                FOREIGN KEY (dataset_id) REFERENCES datasets(id) ON DELETE CASCADE,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS ai_conversations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                dataset_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (dataset_id) REFERENCES datasets(id) ON DELETE CASCADE,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
            """
        )


def get_or_create_secret() -> str:
    env_secret = os.getenv("AUTH_SECRET")
    if env_secret:
        return env_secret
    with get_conn() as conn:
        row = conn.execute("SELECT value FROM app_config WHERE key = 'auth_secret'").fetchone()
        if row:
            return row["value"]
        secret = secrets.token_hex(32)
        conn.execute("INSERT INTO app_config (key, value) VALUES ('auth_secret', ?)", (secret,))
        return secret


def create_user(full_name: str, email: str, password_hash: str, role: str = "HR Analyst") -> dict:
    created = utc_now()
    with get_conn() as conn:
        cur = conn.execute(
            """
            INSERT INTO users (full_name, email, role, password_hash, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (full_name.strip(), email.strip().lower(), role.strip() or "HR Analyst", password_hash, created),
        )
        user_id = cur.lastrowid
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        return dict(row)


def get_user_by_email(email: str) -> dict | None:
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (email.strip().lower(),)).fetchone()
        return dict(row) if row else None


def get_user_by_id(user_id: int) -> dict | None:
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        return dict(row) if row else None


def update_user_settings(
    user_id: int,
    full_name: str | None = None,
    role: str | None = None,
    groq_api_key: str | None = None,
    preferred_model: str | None = None,
    prompt_version: str | None = None,
) -> dict:
    with get_conn() as conn:
        existing = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not existing:
            raise ValueError("User not found")
        new_name = full_name.strip() if full_name is not None and full_name.strip() else existing["full_name"]
        new_role = role.strip() if role is not None and role.strip() else existing["role"]
        new_key = groq_api_key.strip() if groq_api_key is not None else existing["groq_api_key"]
        new_model = preferred_model.strip() if preferred_model is not None and preferred_model.strip() else existing["preferred_model"]
        new_pv = prompt_version.strip() if prompt_version in ("v1", "v2") else existing["prompt_version"]
        conn.execute(
            """
            UPDATE users
            SET full_name = ?, role = ?, groq_api_key = ?, preferred_model = ?, prompt_version = ?
            WHERE id = ?
            """,
            (new_name, new_role, new_key, new_model, new_pv, user_id),
        )
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        return dict(row)


def save_dataset(
    user_id: int,
    name: str,
    filename: str,
    source_type: str,
    df: pd.DataFrame,
    risk_scores: list[float],
    cleaning_notes: list[str],
) -> dict:
    row_count = int(len(df))
    left_count = int(df["left"].sum())
    dept_count = int(df["department"].nunique())
    rate = float(round(df["left"].mean() * 100, 1)) if row_count else 0.0
    created = utc_now()

    with get_conn() as conn:
        cur = conn.execute(
            """
            INSERT INTO datasets (
                user_id, name, filename, source_type, row_count, left_count,
                department_count, attrition_rate_pct, cleaning_notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                name.strip(),
                filename.strip(),
                source_type,
                row_count,
                left_count,
                dept_count,
                rate,
                json.dumps(cleaning_notes),
                created,
            ),
        )
        dataset_id = cur.lastrowid

        rows = [
            (
                dataset_id,
                str(r["emp_id"]),
                str(r["department"]),
                float(r["years_at_company"]),
                float(r["monthly_income"]),
                str(r["overtime"]),
                int(r["job_satisfaction"]),
                str(r["attrition"]),
                int(r["left"]),
                float(risk_scores[idx]) if idx < len(risk_scores) else 0.0,
            )
            for idx, (_, r) in enumerate(df.iterrows())
        ]
        conn.executemany(
            """
            INSERT INTO employees (
                dataset_id, emp_id, department, years_at_company, monthly_income,
                overtime, job_satisfaction, attrition, left_flag, risk_score
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            rows,
        )
        ds_row = conn.execute("SELECT * FROM datasets WHERE id = ?", (dataset_id,)).fetchone()
        return _format_dataset_row(ds_row)


def _format_dataset_row(row: sqlite3.Row) -> dict:
    d = dict(row)
    d["cleaning_notes"] = json.loads(d.get("cleaning_notes") or "[]")
    return d


def list_datasets(user_id: int) -> list[dict]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM datasets WHERE user_id = ? ORDER BY id DESC",
            (user_id,),
        ).fetchall()
        return [_format_dataset_row(r) for r in rows]


def get_dataset(dataset_id: int, user_id: int) -> dict | None:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM datasets WHERE id = ? AND user_id = ?",
            (dataset_id, user_id),
        ).fetchone()
        return _format_dataset_row(row) if row else None


def delete_dataset(dataset_id: int, user_id: int) -> bool:
    with get_conn() as conn:
        cur = conn.execute(
            "DELETE FROM datasets WHERE id = ? AND user_id = ?",
            (dataset_id, user_id),
        )
        return cur.rowcount > 0


def load_dataset_df(dataset_id: int, user_id: int) -> pd.DataFrame | None:
    ds = get_dataset(dataset_id, user_id)
    if not ds:
        return None
    with get_conn() as conn:
        rows = conn.execute(
            """
            SELECT emp_id, department, years_at_company, monthly_income,
                   overtime, job_satisfaction, attrition, left_flag AS left, risk_score
            FROM employees
            WHERE dataset_id = ?
            ORDER BY id ASC
            """,
            (dataset_id,),
        ).fetchall()
        if not rows:
            return pd.DataFrame(
                columns=[
                    "emp_id", "department", "years_at_company", "monthly_income",
                    "overtime", "job_satisfaction", "attrition", "left", "risk_score",
                ]
            )
        return pd.DataFrame([dict(r) for r in rows])


def query_employees(
    dataset_id: int,
    user_id: int,
    search: str = "",
    department: str = "",
    overtime: str = "",
    attrition: str = "",
    sort_by: str = "id",
    sort_dir: str = "asc",
    page: int = 1,
    page_size: int = 25,
) -> dict | None:
    if not get_dataset(dataset_id, user_id):
        return None

    allowed_sort = {
        "id": "id",
        "emp_id": "emp_id",
        "department": "department",
        "years_at_company": "years_at_company",
        "monthly_income": "monthly_income",
        "overtime": "overtime",
        "job_satisfaction": "job_satisfaction",
        "attrition": "attrition",
        "risk_score": "risk_score",
    }
    sort_col = allowed_sort.get(sort_by, "id")
    direction = "DESC" if str(sort_dir).lower() == "desc" else "ASC"

    where = ["dataset_id = ?"]
    params: list = [dataset_id]
    if search.strip():
        where.append("(LOWER(emp_id) LIKE ? OR LOWER(department) LIKE ?)")
        like = f"%{search.strip().lower()}%"
        params.extend([like, like])
    if department and department.lower() != "all":
        where.append("department = ?")
        params.append(department)
    if overtime and overtime.lower() != "all":
        where.append("overtime = ?")
        params.append(overtime)
    if attrition and attrition.lower() != "all":
        where.append("attrition = ?")
        params.append(attrition)

    where_sql = " AND ".join(where)
    offset = max(0, (page - 1) * page_size)

    with get_conn() as conn:
        total = conn.execute(
            f"SELECT COUNT(*) FROM employees WHERE {where_sql}",
            params,
        ).fetchone()[0]
        rows = conn.execute(
            f"""
            SELECT emp_id, department, years_at_company, monthly_income,
                   overtime, job_satisfaction, attrition, risk_score
            FROM employees
            WHERE {where_sql}
            ORDER BY {sort_col} {direction}, id ASC
            LIMIT ? OFFSET ?
            """,
            [*params, page_size, offset],
        ).fetchall()
        return {
            "total": int(total),
            "page": page,
            "page_size": page_size,
            "items": [dict(r) for r in rows],
        }


def save_ai_report(
    dataset_id: int,
    user_id: int,
    model_used: str,
    prompt_version: str,
    briefing: str,
    risk_factors: list[dict],
    actions: list[dict],
    unsupported_figures: list[str],
) -> dict:
    created = utc_now()
    verified = 1 if len(unsupported_figures) == 0 else 0
    with get_conn() as conn:
        cur = conn.execute(
            """
            INSERT INTO ai_reports (
                dataset_id, user_id, model_used, prompt_version, briefing,
                risk_factors_json, actions_json, unsupported_figures_json, verified, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                dataset_id,
                user_id,
                model_used,
                prompt_version,
                briefing,
                json.dumps(risk_factors),
                json.dumps(actions),
                json.dumps(unsupported_figures),
                verified,
                created,
            ),
        )
        row = conn.execute("SELECT * FROM ai_reports WHERE id = ?", (cur.lastrowid,)).fetchone()
        return _format_ai_report(row)


def _format_ai_report(row: sqlite3.Row) -> dict:
    d = dict(row)
    return {
        "id": d["id"],
        "dataset_id": d["dataset_id"],
        "model_used": d["model_used"],
        "prompt_version": d["prompt_version"],
        "briefing": d["briefing"],
        "risk_factors": json.loads(d["risk_factors_json"]),
        "actions": json.loads(d["actions_json"]),
        "unsupported_figures": json.loads(d["unsupported_figures_json"]),
        "verified": bool(d["verified"]),
        "created_at": d["created_at"],
    }


def list_ai_reports(dataset_id: int, user_id: int) -> list[dict]:
    with get_conn() as conn:
        rows = conn.execute(
            """
            SELECT * FROM ai_reports
            WHERE dataset_id = ? AND user_id = ?
            ORDER BY id DESC
            """,
            (dataset_id, user_id),
        ).fetchall()
        return [_format_ai_report(r) for r in rows]


def get_latest_ai_report(dataset_id: int, user_id: int) -> dict | None:
    with get_conn() as conn:
        row = conn.execute(
            """
            SELECT * FROM ai_reports
            WHERE dataset_id = ? AND user_id = ?
            ORDER BY id DESC LIMIT 1
            """,
            (dataset_id, user_id),
        ).fetchone()
        return _format_ai_report(row) if row else None


def add_chat_message(dataset_id: int, user_id: int, role: str, content: str) -> dict:
    created = utc_now()
    with get_conn() as conn:
        cur = conn.execute(
            """
            INSERT INTO ai_conversations (dataset_id, user_id, role, content, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (dataset_id, user_id, role, content, created),
        )
        row = conn.execute("SELECT * FROM ai_conversations WHERE id = ?", (cur.lastrowid,)).fetchone()
        return dict(row)


def get_chat_history(dataset_id: int, user_id: int) -> list[dict]:
    with get_conn() as conn:
        rows = conn.execute(
            """
            SELECT id, role, content, created_at
            FROM ai_conversations
            WHERE dataset_id = ? AND user_id = ?
            ORDER BY id ASC
            """,
            (dataset_id, user_id),
        ).fetchall()
        return [dict(r) for r in rows]


def clear_chat_history(dataset_id: int, user_id: int) -> None:
    with get_conn() as conn:
        conn.execute(
            "DELETE FROM ai_conversations WHERE dataset_id = ? AND user_id = ?",
            (dataset_id, user_id),
        )
