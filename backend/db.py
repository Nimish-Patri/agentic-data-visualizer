import csv
import json
import re
import sqlite3
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import config

_market_summary_cache: dict[str, Any] | None = None
_market_summary_path: Path | None = None

_ALLOWED_SQLITE_ACTIONS = {
    sqlite3.SQLITE_SELECT,
    sqlite3.SQLITE_READ,
    sqlite3.SQLITE_FUNCTION,
}
if hasattr(sqlite3, "SQLITE_RECURSIVE"):
    _ALLOWED_SQLITE_ACTIONS.add(sqlite3.SQLITE_RECURSIVE)


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_app_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(config.APP_DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_app_db() -> None:
    with get_app_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                google_sub TEXT UNIQUE NOT NULL,
                email TEXT NOT NULL,
                name TEXT,
                picture_url TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS dashboards (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS charts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                dashboard_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                chart_type TEXT NOT NULL CHECK(chart_type IN ('line', 'bar')),
                x_key TEXT NOT NULL,
                y_key TEXT NOT NULL,
                sql_query TEXT NOT NULL,
                explanation TEXT,
                data_json TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY(dashboard_id) REFERENCES dashboards(id) ON DELETE CASCADE,
                FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
            );
            """
        )


def _to_float(val: str | None) -> float | None:
    if val is None or val == "":
        return None
    return float(val)


def _to_int(val: str | None) -> int | None:
    if val is None or val == "":
        return None
    return int(float(val))


def init_market_db() -> None:
    global _market_summary_cache, _market_summary_path
    db_path = Path(config.MARKET_DB_PATH)
    if db_path.exists():
        get_market_summary()
        return

    csv_path = Path(config.CSV_PATH)
    if not csv_path.exists():
        raise FileNotFoundError(f"Market CSV not found: {csv_path}")

    conn = sqlite3.connect(db_path)
    try:
        conn.execute(
            """
            CREATE TABLE prices (
                date TEXT,
                open REAL,
                high REAL,
                low REAL,
                close REAL,
                volume INTEGER,
                ticker TEXT
            )
            """
        )
        batch: list[tuple[Any, ...]] = []
        batch_size = 10000
        with csv_path.open("r", encoding="utf-8", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                batch.append(
                    (
                        row.get("date") or None,
                        _to_float(row.get("open")),
                        _to_float(row.get("high")),
                        _to_float(row.get("low")),
                        _to_float(row.get("close")),
                        _to_int(row.get("volume")),
                        row.get("Name") or None,
                    )
                )
                if len(batch) >= batch_size:
                    conn.executemany(
                        "INSERT INTO prices (date, open, high, low, close, volume, ticker) VALUES (?, ?, ?, ?, ?, ?, ?)",
                        batch,
                    )
                    batch.clear()
            if batch:
                conn.executemany(
                    "INSERT INTO prices (date, open, high, low, close, volume, ticker) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    batch,
                )
        conn.execute("CREATE INDEX idx_prices_ticker_date ON prices (ticker, date)")
        conn.execute("CREATE INDEX idx_prices_date ON prices (date)")
        conn.commit()
    except Exception:
        conn.close()
        if db_path.exists():
            db_path.unlink()
        raise
    else:
        conn.close()

    _market_summary_cache = None
    _market_summary_path = None
    get_market_summary()


def _open_market_readonly() -> sqlite3.Connection:
    # Open with URI mode=ro so SQLite refuses writes at the OS/file level.
    uri = Path(config.MARKET_DB_PATH).resolve().as_uri() + "?mode=ro"
    conn = sqlite3.connect(uri, uri=True)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA query_only = ON;")
    return conn


def get_market_summary() -> dict[str, Any]:
    global _market_summary_cache, _market_summary_path
    db_path = Path(config.MARKET_DB_PATH).resolve()
    if _market_summary_cache is not None and _market_summary_path == db_path:
        return _market_summary_cache

    conn = _open_market_readonly()
    try:
        stats = conn.execute(
            "SELECT COUNT(*) AS row_count, MIN(date) AS min_date, MAX(date) AS max_date, COUNT(DISTINCT ticker) AS ticker_count FROM prices"
        ).fetchone()
        samples = [
            dict(r)
            for r in conn.execute(
                "SELECT date, open, high, low, close, volume, ticker FROM prices LIMIT 5"
            ).fetchall()
        ]
    finally:
        conn.close()

    summary = {
        "table": "prices",
        "columns": [
            {"name": "date", "type": "TEXT", "description": "Trading date in YYYY-MM-DD format"},
            {"name": "open", "type": "REAL", "description": "Opening price"},
            {"name": "high", "type": "REAL", "description": "Intraday high price"},
            {"name": "low", "type": "REAL", "description": "Intraday low price"},
            {"name": "close", "type": "REAL", "description": "Closing price"},
            {"name": "volume", "type": "INTEGER", "description": "Shares traded"},
            {"name": "ticker", "type": "TEXT", "description": "Stock ticker symbol (uppercase, e.g. AAPL, MSFT, AAL)"},
        ],
        "row_count": stats["row_count"],
        "min_date": stats["min_date"],
        "max_date": stats["max_date"],
        "ticker_count": stats["ticker_count"],
        "sample_rows": samples,
        "note": "The CSV column 'Name' is stored as 'ticker' in the 'prices' table.",
    }
    _market_summary_cache = summary
    _market_summary_path = db_path
    return summary


def run_readonly_sql(query: str, max_rows: int = 200) -> dict[str, Any]:
    if not isinstance(query, str):
        raise ValueError("SQL query must be a string.")
    cleaned = query.strip()
    if cleaned.endswith(";"):
        cleaned = cleaned[:-1].strip()
    if not cleaned:
        raise ValueError("SQL query cannot be empty.")
    if ";" in cleaned:
        raise ValueError("Multiple SQL statements are not allowed.")
    if not re.match(r"^(select|with)\b", cleaned, re.IGNORECASE):
        raise ValueError("Only SELECT and WITH queries are allowed.")

    conn = _open_market_readonly()
    try:
        # Attach authorizer after PRAGMA query_only so PRAGMA itself is blocked for user SQL.
        def authorizer(action, arg1, arg2, db_name, trigger_name):
            if action in _ALLOWED_SQLITE_ACTIONS:
                return sqlite3.SQLITE_OK
            return sqlite3.SQLITE_DENY

        conn.set_authorizer(authorizer)

        # Abort queries exceeding ~2 seconds so heavy scans cannot stall the worker.
        deadline = time.monotonic() + 2.0

        def progress_handler():
            return 1 if time.monotonic() > deadline else 0

        conn.set_progress_handler(progress_handler, 10000)

        cursor = conn.execute(cleaned)
        columns = [desc[0] for desc in (cursor.description or [])]
        fetched = cursor.fetchmany(max_rows + 1)
        truncated = len(fetched) > max_rows
        rows = [dict(zip(columns, row)) for row in fetched[:max_rows]]
        return {"columns": columns, "rows": rows, "truncated": truncated}
    except sqlite3.OperationalError as exc:
        if "interrupted" in str(exc).lower():
            raise RuntimeError("Query timed out after 2 seconds.") from exc
        raise
    finally:
        conn.close()


def upsert_user(google_sub: str, email: str, name: str | None, picture_url: str | None) -> dict[str, Any]:
    now = utc_now()
    with get_app_conn() as conn:
        conn.execute(
            """
            INSERT INTO users (google_sub, email, name, picture_url, created_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(google_sub) DO UPDATE SET
                email = excluded.email,
                name = excluded.name,
                picture_url = excluded.picture_url
            """,
            (google_sub, email, name, picture_url, now),
        )
        row = conn.execute(
            "SELECT id, google_sub, email, name, picture_url, created_at FROM users WHERE google_sub = ?",
            (google_sub,),
        ).fetchone()
    return dict(row)


def get_user_by_id(user_id: int) -> dict[str, Any] | None:
    with get_app_conn() as conn:
        row = conn.execute(
            "SELECT id, email, name, picture_url FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()
    return dict(row) if row else None


def list_dashboards(user_id: int) -> list[dict[str, Any]]:
    with get_app_conn() as conn:
        rows = conn.execute(
            """
            SELECT d.id, d.title, d.created_at, COUNT(c.id) AS chart_count
            FROM dashboards d
            LEFT JOIN charts c ON c.dashboard_id = d.id
            WHERE d.user_id = ?
            GROUP BY d.id
            ORDER BY d.id DESC
            """,
            (user_id,),
        ).fetchall()
    return [dict(r) for r in rows]


def create_dashboard(user_id: int, title: str) -> dict[str, Any]:
    now = utc_now()
    with get_app_conn() as conn:
        cur = conn.execute(
            "INSERT INTO dashboards (user_id, title, created_at) VALUES (?, ?, ?)",
            (user_id, title, now),
        )
        dashboard_id = cur.lastrowid
    return {"id": dashboard_id, "title": title, "created_at": now, "chart_count": 0}


def _serialize_chart_row(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "dashboard_id": row["dashboard_id"],
        "title": row["title"],
        "chart_type": row["chart_type"],
        "x_key": row["x_key"],
        "y_key": row["y_key"],
        "sql_query": row["sql_query"],
        "explanation": row["explanation"],
        "data": json.loads(row["data_json"]),
        "created_at": row["created_at"],
    }


def get_dashboard_with_charts(user_id: int, dashboard_id: int) -> dict[str, Any] | None:
    with get_app_conn() as conn:
        dash = conn.execute(
            "SELECT id, title, created_at FROM dashboards WHERE id = ? AND user_id = ?",
            (dashboard_id, user_id),
        ).fetchone()
        if not dash:
            return None
        charts = conn.execute(
            """
            SELECT id, dashboard_id, title, chart_type, x_key, y_key, sql_query, explanation, data_json, created_at
            FROM charts
            WHERE dashboard_id = ? AND user_id = ?
            ORDER BY id ASC
            """,
            (dashboard_id, user_id),
        ).fetchall()
    return {
        "id": dash["id"],
        "title": dash["title"],
        "created_at": dash["created_at"],
        "charts": [_serialize_chart_row(c) for c in charts],
    }


def rename_dashboard(user_id: int, dashboard_id: int, title: str) -> dict[str, Any] | None:
    with get_app_conn() as conn:
        cur = conn.execute(
            "UPDATE dashboards SET title = ? WHERE id = ? AND user_id = ?",
            (title, dashboard_id, user_id),
        )
        if cur.rowcount == 0:
            return None
        row = conn.execute(
            "SELECT id, title, created_at FROM dashboards WHERE id = ? AND user_id = ?",
            (dashboard_id, user_id),
        ).fetchone()
    return dict(row)


def delete_dashboard(user_id: int, dashboard_id: int) -> bool:
    with get_app_conn() as conn:
        cur = conn.execute(
            "DELETE FROM dashboards WHERE id = ? AND user_id = ?",
            (dashboard_id, user_id),
        )
    return cur.rowcount > 0


def create_chart(
    user_id: int,
    dashboard_id: int,
    title: str,
    chart_type: str,
    x_key: str,
    y_key: str,
    sql_query: str,
    explanation: str | None,
    data: list[dict[str, Any]],
) -> dict[str, Any] | None:
    now = utc_now()
    data_json = json.dumps(data)
    with get_app_conn() as conn:
        dash = conn.execute(
            "SELECT id FROM dashboards WHERE id = ? AND user_id = ?",
            (dashboard_id, user_id),
        ).fetchone()
        if not dash:
            return None
        cur = conn.execute(
            """
            INSERT INTO charts (dashboard_id, user_id, title, chart_type, x_key, y_key, sql_query, explanation, data_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (dashboard_id, user_id, title, chart_type, x_key, y_key, sql_query, explanation, data_json, now),
        )
        row = conn.execute(
            """
            SELECT id, dashboard_id, title, chart_type, x_key, y_key, sql_query, explanation, data_json, created_at
            FROM charts WHERE id = ?
            """,
            (cur.lastrowid,),
        ).fetchone()
    return _serialize_chart_row(row)


def delete_chart(user_id: int, chart_id: int) -> bool:
    with get_app_conn() as conn:
        cur = conn.execute(
            "DELETE FROM charts WHERE id = ? AND user_id = ?",
            (chart_id, user_id),
        )
    return cur.rowcount > 0


def get_chart(user_id: int, chart_id: int) -> dict[str, Any] | None:
    with get_app_conn() as conn:
        row = conn.execute(
            """
            SELECT id, dashboard_id, title, chart_type, x_key, y_key, sql_query, explanation, data_json, created_at
            FROM charts WHERE id = ? AND user_id = ?
            """,
            (chart_id, user_id),
        ).fetchone()
    return _serialize_chart_row(row) if row else None


def update_chart_data(user_id: int, chart_id: int, data: list[dict[str, Any]]) -> dict[str, Any] | None:
    data_json = json.dumps(data)
    with get_app_conn() as conn:
        cur = conn.execute(
            "UPDATE charts SET data_json = ? WHERE id = ? AND user_id = ?",
            (data_json, chart_id, user_id),
        )
        if cur.rowcount == 0:
            return None
        row = conn.execute(
            """
            SELECT id, dashboard_id, title, chart_type, x_key, y_key, sql_query, explanation, data_json, created_at
            FROM charts WHERE id = ? AND user_id = ?
            """,
            (chart_id, user_id),
        ).fetchone()
    return _serialize_chart_row(row)
