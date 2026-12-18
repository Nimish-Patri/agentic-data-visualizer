import json
import sqlite3
from typing import Any

from langgraph.graph import END, START, StateGraph
from openai import OpenAI
from pydantic import BaseModel, ValidationError
from typing_extensions import TypedDict

import config
import db


class DraftResponse(BaseModel):
    sql_query: str = ""
    chart_type: config.ChartType = "line"
    x_key: str = ""
    y_key: str = ""
    title: str = ""
    explanation: str = ""
    cannot_answer: bool = False


class GraphState(TypedDict):
    messages: list[dict[str, str]]
    attempts: int
    sql_query: str
    sql_error: str
    chart_type: str
    x_key: str
    y_key: str
    title: str
    explanation: str
    rows: list[dict[str, Any]]
    columns: list[str]
    truncated: bool
    cannot_answer: bool


def _build_system_prompt() -> str:
    instructions = config.PROMPT_PATH.read_text(encoding="utf-8")
    summary = db.get_market_summary()
    schema_text = json.dumps(summary, indent=2)
    return f"{instructions}\n\nDatabase summary:\n{schema_text}"


def draft_sql(state: GraphState) -> dict[str, Any]:
    if not config.LLM_API_KEY:
        raise RuntimeError("GEMINI_API_KEY is not configured.")

    client = OpenAI(api_key=config.LLM_API_KEY, base_url=config.LLM_BASE_URL)
    messages: list[dict[str, str]] = [{"role": "system", "content": _build_system_prompt()}]
    for msg in state["messages"]:
        if msg.get("role") in ("user", "assistant"):
            messages.append({"role": msg["role"], "content": msg.get("content", "")})

    if state.get("sql_error"):
        messages.append(
            {
                "role": "user",
                "content": (
                    f"Your previous SQL query failed:\n{state.get('sql_query', '')}\n\n"
                    f"SQLite error: {state['sql_error']}\n"
                    "Fix the query and return the corrected JSON object."
                ),
            }
        )

    completion = client.chat.completions.create(
        model=config.LLM_MODEL,
        temperature=0.1,
        response_format={"type": "json_object"},
        messages=messages,
    )
    raw = completion.choices[0].message.content or "{}"
    try:
        parsed = DraftResponse.model_validate(json.loads(raw))
    except (json.JSONDecodeError, ValidationError) as exc:
        return {
            "sql_query": "",
            "sql_error": f"Model returned invalid JSON response: {exc}",
            "attempts": state.get("attempts", 0) + 1,
            "cannot_answer": False,
        }
    return {
        "sql_query": parsed.sql_query.strip(),
        "sql_error": "",
        "chart_type": parsed.chart_type,
        "x_key": parsed.x_key.strip(),
        "y_key": parsed.y_key.strip(),
        "title": parsed.title.strip(),
        "explanation": parsed.explanation.strip(),
        "cannot_answer": parsed.cannot_answer,
    }


def exec_sql(state: GraphState) -> dict[str, Any]:
    if state.get("cannot_answer"):
        return {"sql_error": "", "rows": [], "columns": [], "truncated": False}
    if state.get("sql_error") or not state.get("sql_query"):
        return {"rows": [], "columns": [], "truncated": False}

    try:
        result = db.run_readonly_sql(state["sql_query"])
    except (ValueError, RuntimeError, sqlite3.Error) as exc:
        return {
            "sql_error": str(exc),
            "attempts": state.get("attempts", 0) + 1,
            "rows": [],
            "columns": [],
            "truncated": False,
        }

    columns = result["columns"]
    rows = result["rows"]
    x_key = state.get("x_key", "")
    y_key = state.get("y_key", "")

    if columns and x_key not in columns:
        x_key = columns[0]
    if columns and y_key not in columns:
        numeric_col = next(
            (c for c in columns if rows and isinstance(rows[0].get(c), (int, float))),
            columns[-1],
        )
        y_key = numeric_col

    return {
        "sql_error": "",
        "rows": rows,
        "columns": columns,
        "truncated": result["truncated"],
        "x_key": x_key,
        "y_key": y_key,
    }


def _route_after_exec(state: GraphState) -> str:
    if state.get("sql_error") and state.get("attempts", 0) < 3:
        return "draft_sql"
    return END


workflow = StateGraph(GraphState)
workflow.add_node("draft_sql", draft_sql)
workflow.add_node("exec_sql", exec_sql)
workflow.add_edge(START, "draft_sql")
workflow.add_edge("draft_sql", "exec_sql")
workflow.add_conditional_edges("exec_sql", _route_after_exec, {"draft_sql": "draft_sql", END: END})

agent_graph = workflow.compile()
