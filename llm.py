"""Groq API calls. Only aggregated JSON is ever passed in (see analysis.build_payload)."""
import json
import os
import re
from pathlib import Path

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:  # python-dotenv optional when using st.secrets
    pass

MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
PROMPT_VERSION = os.getenv("PROMPT_VERSION", "v2")
PROMPT_DIR = Path(__file__).parent / "prompts"
MAX_WORDS = 200
AVAILABLE_MODELS = [
    {"id": "llama-3.3-70b-versatile", "label": "Llama 3.3 70B Versatile (Recommended)"},
    {"id": "llama-3.1-8b-instant", "label": "Llama 3.1 8B Instant (Fast)"},
    {"id": "meta-llama/llama-4-scout-17b-16e-instruct", "label": "Llama 4 Scout 17B"},
    {"id": "qwen/qwen3-32b", "label": "Qwen 3 32B"},
]


class LLMError(Exception):
    """User-friendly error shown in the UI."""


def get_api_key():
    key = os.getenv("GROQ_API_KEY")
    if key:
        return key
    try:
        import streamlit as st
        return st.secrets.get("GROQ_API_KEY")
    except Exception:
        return None


def load_prompt(name: str) -> str:
    return (PROMPT_DIR / f"{name}.txt").read_text(encoding="utf-8")


def _chat(
    system: str,
    user: str,
    api_key: str | None = None,
    model: str | None = None,
    json_mode: bool = True,
    max_tokens: int = 900,
) -> str:
    key = api_key or get_api_key()
    if not key:
        raise LLMError("GROQ_API_KEY not found. Add it to .env, environment variables, or AI Settings.")
    import groq
    try:
        client = groq.Groq(api_key=key)
        kwargs = {
            "model": model or MODEL,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            "temperature": 0.2,
            "max_tokens": max_tokens,
        }
        if json_mode:
            kwargs["response_format"] = {"type": "json_object"}
        resp = client.chat.completions.create(**kwargs)
        return resp.choices[0].message.content or ""
    except groq.AuthenticationError:
        raise LLMError("Groq rejected the API key. Check GROQ_API_KEY.")
    except groq.RateLimitError:
        raise LLMError("Groq rate limit reached. Wait a minute and try again.")
    except groq.APIConnectionError:
        raise LLMError("Could not reach the Groq API. Check your internet connection.")
    except groq.APIError as exc:
        raise LLMError(f"Groq API error: {exc}")


def _parse_json(text: str) -> dict:
    text = re.sub(r"^```(?:json)?|```$", "", text.strip(), flags=re.M).strip()
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        raise ValueError("response was not valid JSON")
    if not isinstance(data, dict):
        raise ValueError("response JSON was not an object")
    return data


def _call_validated(system, user, validator, retries=1, api_key=None, model=None):
    last = "unknown problem"
    for _ in range(retries + 1):
        if api_key is None and model is None:
            raw = _chat(system, user)
        else:
            raw = _chat(system, user, api_key=api_key, model=model)
        try:
            return validator(_parse_json(raw))
        except ValueError as exc:
            last = str(exc)
            user += f"\n\nYour previous reply was rejected: {last}. Return corrected JSON only."
    raise LLMError(f"The AI returned invalid output ({last}). Please click Generate again.")


def _nonempty(d, keys):
    for k in keys:
        if not isinstance(d.get(k), str) or not d[k].strip():
            raise ValueError(f"missing or empty '{k}'")


def _validate_briefing(data: dict) -> dict:
    _nonempty(data, ["briefing"])
    words = len(data["briefing"].split())
    if words > MAX_WORDS:
        raise ValueError(f"briefing has {words} words; maximum is {MAX_WORDS}")
    rf = data.get("risk_factors")
    if not isinstance(rf, list) or len(rf) != 3:
        raise ValueError("risk_factors must be a list of exactly 3 items")
    for item in rf:
        if not isinstance(item, dict):
            raise ValueError("each risk factor must be an object")
        _nonempty(item, ["factor", "figure"])
    return {"briefing": data["briefing"].strip(), "risk_factors": rf}


def _validate_actions(data: dict) -> list:
    acts = data.get("actions")
    if not isinstance(acts, list) or len(acts) != 3:
        raise ValueError("actions must be a list of exactly 3 items")
    for a in acts:
        if not isinstance(a, dict):
            raise ValueError("each action must be an object")
        _nonempty(a, ["action", "target_group", "reason"])
    return [{k: a[k] for k in ("action", "target_group", "reason")} for a in acts]


def generate_briefing(
    payload_json: str,
    api_key: str | None = None,
    model: str | None = None,
    prompt_version: str | None = None,
) -> dict:
    pv = prompt_version or PROMPT_VERSION
    if pv not in ("v1", "v2"):
        pv = "v2"
    system = load_prompt(f"briefing_{pv}")
    return _call_validated(
        system,
        "Attrition tables:\n" + payload_json,
        _validate_briefing,
        api_key=api_key,
        model=model,
    )


def generate_actions(
    payload_json: str,
    risk_factors: list,
    api_key: str | None = None,
    model: str | None = None,
) -> list:
    system = load_prompt("actions_v1")
    user = ("Attrition tables:\n" + payload_json
            + "\n\nRisk factors:\n" + json.dumps(risk_factors, indent=1))
    return _call_validated(
        system,
        user,
        _validate_actions,
        api_key=api_key,
        model=model,
    )


def ask_hr_question(
    payload_json: str,
    question: str,
    history: list[dict] | None = None,
    api_key: str | None = None,
    model: str | None = None,
) -> str:
    """Answer an HR analytics follow-up question strictly from aggregated tables."""
    assert "emp_id" not in payload_json, "Employee identifiers must never be sent to the API"
    system = (
        "You are an HR analytics advisor. Answer the user's question using ONLY the aggregated "
        "attrition tables provided. Quote exact numbers (attrition_rate_pct, employees, left) from "
        "the tables. Flag any group with low_sample: true as having too few employees to draw conclusions. "
        "Use associative wording ('is associated with', 'coincides with') and state clearly that "
        "correlation does not prove causation. Never invent numbers or speculate on personal attributes. "
        "Keep answers clear, concise, and actionable (under 180 words)."
    )
    convo = ""
    if history:
        recent = history[-4:]
        convo = "\n\nRecent conversation:\n" + "\n".join(
            f"{m.get('role', 'user').upper()}: {m.get('content', '')}" for m in recent
        )
    user = f"Aggregated Attrition Tables:\n{payload_json}{convo}\n\nQuestion: {question.strip()}"
    return _chat(system, user, api_key=api_key, model=model, json_mode=False, max_tokens=600)
