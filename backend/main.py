from contextlib import asynccontextmanager
import html
from pathlib import Path
import re
import sqlite3
from typing import Any, Literal

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse
from pydantic import BaseModel

import auth
import config
import db
from graph import agent_graph


@asynccontextmanager
async def lifespan(_app: FastAPI):
    db.init_app_db()
    db.init_market_db()
    yield


app = FastAPI(title="S&P 500 Analytics API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[config.FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)


class DashboardInput(BaseModel):
    title: str
    description: str | None = None


class ShareInput(BaseModel):
    email: str


_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _require_dashboard_owner(user_id: int, dashboard_id: str, detail: str = "Only the dashboard owner can edit this dashboard.") -> None:
    access = db.get_dashboard_access(user_id, dashboard_id)
    if access is None:
        raise HTTPException(status_code=404, detail="Dashboard not found.")
    if access != "owner":
        raise HTTPException(status_code=403, detail=detail)


def _require_chart_owner(user_id: int, chart_id: int) -> None:
    access = db.get_chart_access(user_id, chart_id)
    if access is None:
        raise HTTPException(status_code=404, detail="Chart not found.")
    if access != "owner":
        raise HTTPException(status_code=403, detail="Only the dashboard owner can edit this chart.")


class ChartCreateInput(BaseModel):
    title: str
    chart_type: config.ChartType
    x_key: str
    y_key: str
    sql_query: str
    explanation: str | None = ""
    data: list[dict[str, Any]]


class ChartReorderInput(BaseModel):
    chart_ids: list[int]


class ChartLayoutItemInput(BaseModel):
    chart_id: int
    x: int
    y: int
    w: int
    h: int


class DashboardLayoutInput(BaseModel):
    items: list[ChartLayoutItemInput]


class ChatMessageInput(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    messages: list[ChatMessageInput]


class QueryRequest(BaseModel):
    sql_query: str


@app.get("/api/health")
def health():
    return {"ok": True}


@app.get("/api/schema")
def get_schema(_user: dict = Depends(auth.get_current_user)):
    return db.get_market_summary()


@app.get("/api/dashboards")
def list_dashboards(user: dict = Depends(auth.get_current_user)):
    return db.list_dashboards(user["id"])


@app.post("/api/dashboards", status_code=201)
def create_dashboard(payload: DashboardInput, user: dict = Depends(auth.get_current_user)):
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Dashboard title is required.")
    return db.create_dashboard(user["id"], title, payload.description or "")


@app.get("/api/dashboards/{dashboard_id}")
def get_dashboard(dashboard_id: str, user: dict = Depends(auth.get_current_user)):
    dashboard = db.get_dashboard_with_charts(user["id"], dashboard_id)
    if not dashboard:
        raise HTTPException(status_code=404, detail="Dashboard not found.")
    return dashboard


@app.patch("/api/dashboards/{dashboard_id}")
def rename_dashboard(
    dashboard_id: str,
    payload: DashboardInput,
    user: dict = Depends(auth.get_current_user),
):
    _require_dashboard_owner(user["id"], dashboard_id)
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Dashboard title is required.")
    updated = db.rename_dashboard(user["id"], dashboard_id, title, payload.description)
    if not updated:
        raise HTTPException(status_code=404, detail="Dashboard not found.")
    return updated


@app.delete("/api/dashboards/{dashboard_id}")
def delete_dashboard(dashboard_id: str, user: dict = Depends(auth.get_current_user)):
    _require_dashboard_owner(user["id"], dashboard_id, "Only the dashboard owner can delete this dashboard.")
    if not db.delete_dashboard(user["id"], dashboard_id):
        raise HTTPException(status_code=404, detail="Dashboard not found.")
    return {"ok": True}


@app.get("/api/dashboards/{dashboard_id}/shares")
def list_shares(dashboard_id: str, user: dict = Depends(auth.get_current_user)):
    _require_dashboard_owner(user["id"], dashboard_id, "Only the dashboard owner can manage sharing.")
    shares = db.list_dashboard_shares(user["id"], dashboard_id)
    if shares is None:
        raise HTTPException(status_code=404, detail="Dashboard not found.")
    return shares


@app.post("/api/dashboards/{dashboard_id}/shares", status_code=201)
def create_share(
    dashboard_id: str,
    payload: ShareInput,
    user: dict = Depends(auth.get_current_user),
):
    _require_dashboard_owner(user["id"], dashboard_id, "Only the dashboard owner can share this dashboard.")
    email = payload.email.strip().lower()
    if not _EMAIL_RE.match(email):
        raise HTTPException(status_code=400, detail="Enter a valid email address.")
    if email == (user.get("email") or "").strip().lower():
        raise HTTPException(status_code=400, detail="You already own this dashboard.")
    recipient = db.get_user_by_email(email)
    if not recipient:
        raise HTTPException(
            status_code=404,
            detail="No account found for that email. They must sign in at least once first.",
        )
    try:
        share = db.add_dashboard_share(user["id"], dashboard_id, recipient["id"])
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="Dashboard is already shared with this user.")
    if not share:
        raise HTTPException(status_code=404, detail="Dashboard not found.")
    return share


@app.delete("/api/dashboards/{dashboard_id}/shares/{shared_user_id}")
def delete_share(
    dashboard_id: str,
    shared_user_id: int,
    user: dict = Depends(auth.get_current_user),
):
    _require_dashboard_owner(user["id"], dashboard_id, "Only the dashboard owner can manage sharing.")
    if not db.remove_dashboard_share(user["id"], dashboard_id, shared_user_id):
        raise HTTPException(status_code=404, detail="Share not found.")
    return {"ok": True}


@app.post("/api/dashboards/{dashboard_id}/charts", status_code=201)
def create_chart(
    dashboard_id: str,
    payload: ChartCreateInput,
    user: dict = Depends(auth.get_current_user),
):
    _require_dashboard_owner(user["id"], dashboard_id)
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Chart title is required.")
    chart = db.create_chart(
        user_id=user["id"],
        public_id=dashboard_id,
        title=title,
        chart_type=payload.chart_type,
        x_key=payload.x_key,
        y_key=payload.y_key,
        sql_query=payload.sql_query,
        explanation=payload.explanation or "",
        data=payload.data,
    )
    if not chart:
        raise HTTPException(status_code=404, detail="Dashboard not found.")
    return chart


@app.put("/api/dashboards/{dashboard_id}/charts/order")
def reorder_charts(
    dashboard_id: str,
    payload: ChartReorderInput,
    user: dict = Depends(auth.get_current_user),
):
    _require_dashboard_owner(user["id"], dashboard_id)
    ordered_ids = db.reorder_charts(user["id"], dashboard_id, payload.chart_ids)
    if ordered_ids is None:
        raise HTTPException(status_code=404, detail="Dashboard not found.")
    return {"ok": True, "chart_ids": ordered_ids}


@app.put("/api/dashboards/{dashboard_id}/layout")
def update_dashboard_layout(
    dashboard_id: str,
    payload: DashboardLayoutInput,
    user: dict = Depends(auth.get_current_user),
):
    _require_dashboard_owner(user["id"], dashboard_id)
    layouts = db.update_dashboard_layout(
        user["id"],
        dashboard_id,
        [item.model_dump() for item in payload.items],
    )
    if layouts is None:
        raise HTTPException(status_code=404, detail="Dashboard not found.")
    return {"ok": True, "layouts": layouts}


@app.get("/api/charts/{chart_id}")
def get_chart(chart_id: int, user: dict = Depends(auth.get_current_user)):
    _require_chart_owner(user["id"], chart_id)
    chart = db.get_chart(user["id"], chart_id)
    if not chart:
        raise HTTPException(status_code=404, detail="Chart not found.")
    return chart


@app.put("/api/charts/{chart_id}")
def update_chart(
    chart_id: int,
    payload: ChartCreateInput,
    user: dict = Depends(auth.get_current_user),
):
    _require_chart_owner(user["id"], chart_id)
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Chart title is required.")
    chart = db.update_chart(
        user_id=user["id"],
        chart_id=chart_id,
        title=title,
        chart_type=payload.chart_type,
        x_key=payload.x_key,
        y_key=payload.y_key,
        sql_query=payload.sql_query,
        explanation=payload.explanation or "",
        data=payload.data,
    )
    if not chart:
        raise HTTPException(status_code=404, detail="Chart not found.")
    return chart


@app.delete("/api/charts/{chart_id}")
def delete_chart(chart_id: int, user: dict = Depends(auth.get_current_user)):
    _require_chart_owner(user["id"], chart_id)
    if not db.delete_chart(user["id"], chart_id):
        raise HTTPException(status_code=404, detail="Chart not found.")
    return {"ok": True}


@app.post("/api/charts/{chart_id}/refresh")
def refresh_chart(chart_id: int, user: dict = Depends(auth.get_current_user)):
    _require_chart_owner(user["id"], chart_id)
    chart = db.get_chart(user["id"], chart_id)
    if not chart:
        raise HTTPException(status_code=404, detail="Chart not found.")
    try:
        result = db.run_readonly_sql(chart["sql_query"])
    except (ValueError, RuntimeError, sqlite3.Error) as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    updated = db.update_chart_data(user["id"], chart_id, result["rows"])
    if not updated:
        raise HTTPException(status_code=404, detail="Chart not found.")
    return updated


@app.post("/api/chat")
def chat(payload: ChatRequest, _user: dict = Depends(auth.get_current_user)):
    if not payload.messages:
        raise HTTPException(status_code=400, detail="Messages cannot be empty.")

    initial_state = {
        "messages": [m.model_dump() for m in payload.messages],
        "attempts": 0,
        "sql_query": "",
        "sql_error": "",
        "chart_type": "line",
        "x_key": "",
        "y_key": "",
        "title": "",
        "explanation": "",
        "rows": [],
        "columns": [],
        "truncated": False,
        "cannot_answer": False,
    }
    try:
        output = agent_graph.invoke(initial_state)
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to generate chart: {exc}")

    if output.get("cannot_answer"):
        return {
            "reply": output.get("explanation") or "I can only answer questions about the S&P 500 dataset.",
            "chart": None,
        }

    if output.get("sql_error") or not output.get("sql_query"):
        return {
            "reply": output.get("sql_error") or "Unable to run a valid SQL query for that request.",
            "chart": None,
        }

    return {
        "reply": output.get("explanation") or "Query executed.",
        "chart": {
            "title": output.get("title") or "Untitled chart",
            "chart_type": output.get("chart_type") or "line",
            "x_key": output.get("x_key") or "",
            "y_key": output.get("y_key") or "",
            "sql_query": output.get("sql_query") or "",
            "explanation": output.get("explanation") or "",
            "rows": output.get("rows") or [],
            "columns": output.get("columns") or [],
            "truncated": bool(output.get("truncated")),
        },
    }


@app.post("/api/query")
def run_query(payload: QueryRequest, _user: dict = Depends(auth.get_current_user)):
    try:
        return db.run_readonly_sql(payload.sql_query)
    except (ValueError, RuntimeError, sqlite3.Error) as exc:
        raise HTTPException(status_code=400, detail=str(exc))


_VALID_HOST_RE = re.compile(r"^[A-Za-z0-9.\-:[\]]+$")


def _resolve_public_origin(request: Request) -> str:
    proto = (request.headers.get("x-forwarded-proto") or request.url.scheme or "").split(",")[0].strip().lower()
    host = (request.headers.get("x-forwarded-host") or request.headers.get("host") or request.url.netloc or "").split(",")[0].strip()
    if proto in ("http", "https") and host and _VALID_HOST_RE.match(host) and host != "testserver":
        return f"{proto}://{host}"
    return config.FRONTEND_URL


def _render_spa_index(index_html: str, origin: str, full_path: str) -> str:
    clean_origin = origin.rstrip("/")
    clean_path = f"/{full_path.lstrip('/')}" if full_path else "/"
    escaped_image = html.escape(f"{clean_origin}/og-image.png", quote=True)
    escaped_url = html.escape(f"{clean_origin}{clean_path}", quote=True)
    rendered = index_html.replace('content="/og-image.png"', f'content="{escaped_image}"')
    og_url_tag = f'    <meta property="og:url" content="{escaped_url}" />\n'
    if 'property="og:url"' not in rendered and "</head>" in rendered:
        rendered = rendered.replace("</head>", f"{og_url_tag}  </head>", 1)
    return rendered


def _mount_frontend_spa(application: FastAPI, static_dir: Path | None) -> None:
    if not static_dir or not static_dir.is_dir():
        return
    resolved_root = static_dir.resolve()
    index_file = resolved_root / "index.html"
    if not index_file.is_file():
        return
    index_template = index_file.read_text(encoding="utf-8")

    @application.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str, request: Request):
        if full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found.")
        if full_path:
            candidate = (resolved_root / full_path).resolve()
            if candidate.is_relative_to(resolved_root) and candidate.is_file():
                return FileResponse(candidate)
        origin = _resolve_public_origin(request)
        return HTMLResponse(
            content=_render_spa_index(index_template, origin, full_path),
            headers={"Cache-Control": "no-cache"},
        )


_mount_frontend_spa(app, config.STATIC_DIR)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
