import csv
import json
import re
import secrets
import sqlite3
import time
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

import config

_PUBLIC_ID_RE = re.compile(r"^[A-Za-z0-9_-]{16,64}$")
_CHART_TYPE_SQL = ", ".join(f"'{t}'" for t in config.ALLOWED_CHART_TYPES)

_market_summary_cache: dict[str, Any] | None = None
_market_summary_path: Path | None = None

_ALLOWED_SQLITE_ACTIONS = {
    sqlite3.SQLITE_SELECT,
    sqlite3.SQLITE_READ,
    sqlite3.SQLITE_FUNCTION,
}
if hasattr(sqlite3, "SQLITE_RECURSIVE"):
    _ALLOWED_SQLITE_ACTIONS.add(sqlite3.SQLITE_RECURSIVE)

_CHART_SELECT = """
    SELECT
        c.id,
        d.public_id AS dashboard_public_id,
        c.title,
        c.chart_type,
        c.x_key,
        c.y_key,
        c.sql_query,
        c.explanation,
        c.data_json,
        c.created_at
    FROM charts c
    JOIN dashboards d ON d.id = c.dashboard_id
"""

_DASHBOARD_OWNER_SELECT = """
    SELECT
        d.public_id,
        d.title,
        d.description,
        d.created_at,
        d.user_id AS owner_id,
        u.email AS owner_email,
        u.name AS owner_name,
        u.picture_url AS owner_picture_url,
        (SELECT COUNT(*) FROM charts c WHERE c.dashboard_id = d.id) AS chart_count,
        1 AS is_owner,
        (SELECT COUNT(*) FROM dashboard_shares ds2 WHERE ds2.dashboard_id = d.id) AS share_count
    FROM dashboards d
    JOIN users u ON u.id = d.user_id
"""

_CREATE_CHARTS_SQL = f"""
    CREATE TABLE IF NOT EXISTS charts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        dashboard_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        chart_type TEXT NOT NULL CHECK(chart_type IN ({_CHART_TYPE_SQL})),
        x_key TEXT NOT NULL,
        y_key TEXT NOT NULL,
        sql_query TEXT NOT NULL,
        explanation TEXT,
        data_json TEXT NOT NULL,
        position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        FOREIGN KEY(dashboard_id) REFERENCES dashboards(id) ON DELETE CASCADE,
        FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
"""


def generate_public_id() -> str:
    return secrets.token_urlsafe(16)


def is_valid_public_id(value: str) -> bool:
    return isinstance(value, str) and bool(_PUBLIC_ID_RE.match(value))


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def get_app_conn() -> Iterator[sqlite3.Connection]:
    db_path = Path(config.APP_DB_PATH)
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path, timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _migrate_charts_check_constraint(conn: sqlite3.Connection) -> None:
    row = conn.execute(
        "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'charts'"
    ).fetchone()
    if not row or not row["sql"]:
        return
    if "'horizontal_bar'" in row["sql"]:
        return
    conn.commit()
    conn.execute("PRAGMA foreign_keys = OFF;")
    try:
        chart_columns = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(charts)").fetchall()
        }
        has_position = "position" in chart_columns
        insert_cols = (
            "id, dashboard_id, user_id, title, chart_type, x_key, y_key, sql_query, explanation, data_json, position, created_at"
            if has_position
            else "id, dashboard_id, user_id, title, chart_type, x_key, y_key, sql_query, explanation, data_json, created_at"
        )
        conn.executescript(
            f"""
            BEGIN;
            CREATE TABLE charts_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                dashboard_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                chart_type TEXT NOT NULL CHECK(chart_type IN ({_CHART_TYPE_SQL})),
                x_key TEXT NOT NULL,
                y_key TEXT NOT NULL,
                sql_query TEXT NOT NULL,
                explanation TEXT,
                data_json TEXT NOT NULL,
                position INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                FOREIGN KEY(dashboard_id) REFERENCES dashboards(id) ON DELETE CASCADE,
                FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
            );
            INSERT INTO charts_new ({insert_cols})
            SELECT {insert_cols}
            FROM charts;
            DROP TABLE charts;
            ALTER TABLE charts_new RENAME TO charts;
            COMMIT;
            """
        )
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.execute("PRAGMA foreign_keys = ON;")


def init_app_db() -> None:
    with get_app_conn() as conn:
        conn.executescript(
            f"""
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
                public_id TEXT UNIQUE NOT NULL,
                user_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL,
                FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            {_CREATE_CHARTS_SQL}

            CREATE TABLE IF NOT EXISTS dashboard_shares (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                dashboard_id INTEGER NOT NULL,
                shared_with_user_id INTEGER NOT NULL,
                created_at TEXT NOT NULL,
                UNIQUE(dashboard_id, shared_with_user_id),
                FOREIGN KEY(dashboard_id) REFERENCES dashboards(id) ON DELETE CASCADE,
                FOREIGN KEY(shared_with_user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_dashboard_shares_recipient
                ON dashboard_shares (shared_with_user_id);
            CREATE INDEX IF NOT EXISTS idx_dashboard_shares_dashboard
                ON dashboard_shares (dashboard_id);
            CREATE INDEX IF NOT EXISTS idx_users_email_lower
                ON users (LOWER(email));
            """
        )

        # Backfill columns added after the initial schema.
        columns = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(dashboards)").fetchall()
        }
        if "description" not in columns:
            conn.execute(
                "ALTER TABLE dashboards ADD COLUMN description TEXT NOT NULL DEFAULT ''"
            )
        if "public_id" not in columns:
            conn.execute("ALTER TABLE dashboards ADD COLUMN public_id TEXT")

        chart_columns = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(charts)").fetchall()
        }
        if "position" not in chart_columns:
            conn.execute(
                "ALTER TABLE charts ADD COLUMN position INTEGER NOT NULL DEFAULT 0"
            )
            dash_ids = conn.execute(
                "SELECT DISTINCT dashboard_id FROM charts"
            ).fetchall()
            for d_row in dash_ids:
                c_rows = conn.execute(
                    "SELECT id FROM charts WHERE dashboard_id = ? ORDER BY id ASC",
                    (d_row["dashboard_id"],),
                ).fetchall()
                for idx, c_row in enumerate(c_rows):
                    conn.execute(
                        "UPDATE charts SET position = ? WHERE id = ?",
                        (idx, c_row["id"]),
                    )

        missing_ids = conn.execute(
            "SELECT id FROM dashboards WHERE public_id IS NULL OR public_id = ''"
        ).fetchall()
        for row in missing_ids:
            conn.execute(
                "UPDATE dashboards SET public_id = ? WHERE id = ?",
                (generate_public_id(), row["id"]),
            )
        conn.execute(
            "CREATE UNIQUE INDEX IF NOT EXISTS idx_dashboards_public_id ON dashboards (public_id)"
        )

        _migrate_charts_check_constraint(conn)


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

    db_path.parent.mkdir(parents=True, exist_ok=True)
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
        def authorizer(action, _arg1, _arg2, _db_name, _trigger_name):
            return sqlite3.SQLITE_OK if action in _ALLOWED_SQLITE_ACTIONS else sqlite3.SQLITE_DENY

        conn.set_authorizer(authorizer)

        # Abort queries exceeding ~2 seconds so heavy scans cannot stall the worker.
        deadline = time.monotonic() + 2.0
        conn.set_progress_handler(lambda: 1 if time.monotonic() > deadline else 0, 10000)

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


def get_user_by_email(email: str) -> dict[str, Any] | None:
    with get_app_conn() as conn:
        row = conn.execute(
            "SELECT id, email, name, picture_url FROM users WHERE LOWER(email) = LOWER(?) ORDER BY id ASC LIMIT 1",
            (email.strip(),),
        ).fetchone()
    return dict(row) if row else None


def _serialize_dashboard_row(row: sqlite3.Row) -> dict[str, Any]:
    is_owner = bool(row["is_owner"])
    return {
        "id": row["public_id"],
        "title": row["title"],
        "description": row["description"] or "",
        "created_at": row["created_at"],
        "chart_count": row["chart_count"],
        "is_owner": is_owner,
        "access": "owner" if is_owner else "view",
        "share_count": row["share_count"] if is_owner else 0,
        "owner": {
            "id": row["owner_id"],
            "email": row["owner_email"],
            "name": row["owner_name"],
            "picture_url": row["owner_picture_url"],
        },
    }


def _serialize_chart_row(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "dashboard_id": row["dashboard_public_id"],
        "title": row["title"],
        "chart_type": row["chart_type"],
        "x_key": row["x_key"],
        "y_key": row["y_key"],
        "sql_query": row["sql_query"],
        "explanation": row["explanation"],
        "data": json.loads(row["data_json"]),
        "created_at": row["created_at"],
    }


def _resolve_access(row: sqlite3.Row | None, user_id: int) -> str | None:
    if not row:
        return None
    if row["owner_id"] == user_id:
        return "owner"
    if row["is_shared"]:
        return "view"
    return None


def get_dashboard_access(user_id: int, public_id: str) -> str | None:
    if not is_valid_public_id(public_id):
        return None
    with get_app_conn() as conn:
        row = conn.execute(
            """
            SELECT
                d.user_id AS owner_id,
                EXISTS(
                    SELECT 1 FROM dashboard_shares ds
                    WHERE ds.dashboard_id = d.id AND ds.shared_with_user_id = ?
                ) AS is_shared
            FROM dashboards d
            WHERE d.public_id = ?
            """,
            (user_id, public_id),
        ).fetchone()
    return _resolve_access(row, user_id)


def get_chart_access(user_id: int, chart_id: int) -> str | None:
    with get_app_conn() as conn:
        row = conn.execute(
            """
            SELECT
                d.user_id AS owner_id,
                EXISTS(
                    SELECT 1 FROM dashboard_shares ds
                    WHERE ds.dashboard_id = d.id AND ds.shared_with_user_id = ?
                ) AS is_shared
            FROM charts c
            JOIN dashboards d ON d.id = c.dashboard_id
            WHERE c.id = ?
            """,
            (user_id, chart_id),
        ).fetchone()
    return _resolve_access(row, user_id)


def list_dashboards(user_id: int) -> list[dict[str, Any]]:
    with get_app_conn() as conn:
        rows = conn.execute(
            """
            SELECT
                d.public_id,
                d.title,
                d.description,
                d.created_at,
                d.user_id AS owner_id,
                u.email AS owner_email,
                u.name AS owner_name,
                u.picture_url AS owner_picture_url,
                (SELECT COUNT(*) FROM charts c WHERE c.dashboard_id = d.id) AS chart_count,
                CASE WHEN d.user_id = ? THEN 1 ELSE 0 END AS is_owner,
                CASE
                    WHEN d.user_id = ? THEN (
                        SELECT COUNT(*) FROM dashboard_shares ds2 WHERE ds2.dashboard_id = d.id
                    )
                    ELSE 0
                END AS share_count
            FROM dashboards d
            JOIN users u ON u.id = d.user_id
            LEFT JOIN dashboard_shares ds
                ON ds.dashboard_id = d.id AND ds.shared_with_user_id = ?
            WHERE d.user_id = ? OR ds.shared_with_user_id = ?
            ORDER BY is_owner DESC, d.id DESC
            """,
            (user_id, user_id, user_id, user_id, user_id),
        ).fetchall()
    return [_serialize_dashboard_row(r) for r in rows]


def create_dashboard(user_id: int, title: str, description: str = "") -> dict[str, Any]:
    now = utc_now()
    public_id = generate_public_id()
    with get_app_conn() as conn:
        cur = conn.execute(
            "INSERT INTO dashboards (public_id, user_id, title, description, created_at) VALUES (?, ?, ?, ?, ?)",
            (public_id, user_id, title, (description or "").strip(), now),
        )
        row = conn.execute(
            f"{_DASHBOARD_OWNER_SELECT} WHERE d.id = ?",
            (cur.lastrowid,),
        ).fetchone()
    return _serialize_dashboard_row(row)


def get_dashboard_with_charts(user_id: int, public_id: str) -> dict[str, Any] | None:
    if not is_valid_public_id(public_id):
        return None
    with get_app_conn() as conn:
        dash = conn.execute(
            """
            SELECT
                d.id AS internal_id,
                d.public_id,
                d.title,
                d.description,
                d.created_at,
                d.user_id AS owner_id,
                u.email AS owner_email,
                u.name AS owner_name,
                u.picture_url AS owner_picture_url,
                (SELECT COUNT(*) FROM charts c WHERE c.dashboard_id = d.id) AS chart_count,
                CASE WHEN d.user_id = ? THEN 1 ELSE 0 END AS is_owner,
                CASE
                    WHEN d.user_id = ? THEN (
                        SELECT COUNT(*) FROM dashboard_shares ds2 WHERE ds2.dashboard_id = d.id
                    )
                    ELSE 0
                END AS share_count
            FROM dashboards d
            JOIN users u ON u.id = d.user_id
            LEFT JOIN dashboard_shares ds
                ON ds.dashboard_id = d.id AND ds.shared_with_user_id = ?
            WHERE d.public_id = ? AND (d.user_id = ? OR ds.shared_with_user_id = ?)
            """,
            (user_id, user_id, user_id, public_id, user_id, user_id),
        ).fetchone()
        if not dash:
            return None
        charts = conn.execute(
            f"{_CHART_SELECT} WHERE c.dashboard_id = ? AND c.user_id = ? ORDER BY c.position ASC, c.id ASC",
            (dash["internal_id"], dash["owner_id"]),
        ).fetchall()
    result = _serialize_dashboard_row(dash)
    result["charts"] = [_serialize_chart_row(c) for c in charts]
    return result


def rename_dashboard(
    user_id: int,
    public_id: str,
    title: str,
    description: str | None = None,
) -> dict[str, Any] | None:
    if not is_valid_public_id(public_id):
        return None
    with get_app_conn() as conn:
        if description is None:
            cur = conn.execute(
                "UPDATE dashboards SET title = ? WHERE public_id = ? AND user_id = ?",
                (title, public_id, user_id),
            )
        else:
            cur = conn.execute(
                "UPDATE dashboards SET title = ?, description = ? WHERE public_id = ? AND user_id = ?",
                (title, description.strip(), public_id, user_id),
            )
        if cur.rowcount == 0:
            return None
        row = conn.execute(
            f"{_DASHBOARD_OWNER_SELECT} WHERE d.public_id = ? AND d.user_id = ?",
            (public_id, user_id),
        ).fetchone()
    return _serialize_dashboard_row(row)


def list_dashboard_shares(owner_user_id: int, public_id: str) -> list[dict[str, Any]] | None:
    if not is_valid_public_id(public_id):
        return None
    with get_app_conn() as conn:
        dash = conn.execute(
            "SELECT id FROM dashboards WHERE public_id = ? AND user_id = ?",
            (public_id, owner_user_id),
        ).fetchone()
        if not dash:
            return None
        rows = conn.execute(
            """
            SELECT u.id, u.email, u.name, u.picture_url, ds.created_at AS shared_at
            FROM dashboard_shares ds
            JOIN users u ON u.id = ds.shared_with_user_id
            WHERE ds.dashboard_id = ?
            ORDER BY ds.id DESC
            """,
            (dash["id"],),
        ).fetchall()
    return [dict(r) for r in rows]


def add_dashboard_share(
    owner_user_id: int,
    public_id: str,
    shared_with_user_id: int,
) -> dict[str, Any] | None:
    if not is_valid_public_id(public_id):
        return None
    with get_app_conn() as conn:
        dash = conn.execute(
            "SELECT id FROM dashboards WHERE public_id = ? AND user_id = ?",
            (public_id, owner_user_id),
        ).fetchone()
        if not dash:
            return None
        conn.execute(
            "INSERT INTO dashboard_shares (dashboard_id, shared_with_user_id, created_at) VALUES (?, ?, ?)",
            (dash["id"], shared_with_user_id, utc_now()),
        )
        row = conn.execute(
            """
            SELECT u.id, u.email, u.name, u.picture_url, ds.created_at AS shared_at
            FROM dashboard_shares ds
            JOIN users u ON u.id = ds.shared_with_user_id
            WHERE ds.dashboard_id = ? AND ds.shared_with_user_id = ?
            """,
            (dash["id"], shared_with_user_id),
        ).fetchone()
    return dict(row) if row else None


def remove_dashboard_share(
    owner_user_id: int,
    public_id: str,
    shared_with_user_id: int,
) -> bool:
    if not is_valid_public_id(public_id):
        return False
    with get_app_conn() as conn:
        cur = conn.execute(
            """
            DELETE FROM dashboard_shares
            WHERE shared_with_user_id = ?
              AND dashboard_id = (
                  SELECT id FROM dashboards WHERE public_id = ? AND user_id = ?
              )
            """,
            (shared_with_user_id, public_id, owner_user_id),
        )
    return cur.rowcount > 0


def delete_dashboard(user_id: int, public_id: str) -> bool:
    if not is_valid_public_id(public_id):
        return False
    with get_app_conn() as conn:
        cur = conn.execute(
            "DELETE FROM dashboards WHERE public_id = ? AND user_id = ?",
            (public_id, user_id),
        )
    return cur.rowcount > 0


def create_chart(
    user_id: int,
    public_id: str,
    title: str,
    chart_type: str,
    x_key: str,
    y_key: str,
    sql_query: str,
    explanation: str | None,
    data: list[dict[str, Any]],
) -> dict[str, Any] | None:
    if not is_valid_public_id(public_id):
        return None
    with get_app_conn() as conn:
        dash = conn.execute(
            "SELECT id FROM dashboards WHERE public_id = ? AND user_id = ?",
            (public_id, user_id),
        ).fetchone()
        if not dash:
            return None
        pos_row = conn.execute(
            "SELECT COALESCE(MAX(position), -1) + 1 AS next_pos FROM charts WHERE dashboard_id = ?",
            (dash["id"],),
        ).fetchone()
        next_pos = pos_row["next_pos"] if pos_row else 0
        cur = conn.execute(
            """
            INSERT INTO charts (dashboard_id, user_id, title, chart_type, x_key, y_key, sql_query, explanation, data_json, position, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                dash["id"],
                user_id,
                title,
                chart_type,
                x_key,
                y_key,
                sql_query,
                explanation,
                json.dumps(data),
                next_pos,
                utc_now(),
            ),
        )
        row = conn.execute(f"{_CHART_SELECT} WHERE c.id = ?", (cur.lastrowid,)).fetchone()
    return _serialize_chart_row(row)


def update_chart(
    user_id: int,
    chart_id: int,
    title: str,
    chart_type: str,
    x_key: str,
    y_key: str,
    sql_query: str,
    explanation: str | None,
    data: list[dict[str, Any]],
) -> dict[str, Any] | None:
    with get_app_conn() as conn:
        cur = conn.execute(
            """
            UPDATE charts
            SET title = ?, chart_type = ?, x_key = ?, y_key = ?, sql_query = ?, explanation = ?, data_json = ?
            WHERE id = ? AND user_id = ?
            """,
            (
                title,
                chart_type,
                x_key,
                y_key,
                sql_query,
                explanation,
                json.dumps(data),
                chart_id,
                user_id,
            ),
        )
        if cur.rowcount == 0:
            return None
        row = conn.execute(
            f"{_CHART_SELECT} WHERE c.id = ? AND c.user_id = ?",
            (chart_id, user_id),
        ).fetchone()
    return _serialize_chart_row(row)


def reorder_charts(user_id: int, public_id: str, chart_ids: list[int]) -> list[int] | None:
    if not is_valid_public_id(public_id):
        return None
    with get_app_conn() as conn:
        dash = conn.execute(
            "SELECT id FROM dashboards WHERE public_id = ? AND user_id = ?",
            (public_id, user_id),
        ).fetchone()
        if not dash:
            return None

        existing_rows = conn.execute(
            "SELECT id FROM charts WHERE dashboard_id = ? AND user_id = ? ORDER BY position ASC, id ASC",
            (dash["id"], user_id),
        ).fetchall()
        existing_ids = [row["id"] for row in existing_rows]
        existing_set = set(existing_ids)

        requested = [cid for cid in dict.fromkeys(chart_ids) if cid in existing_set]
        requested_set = set(requested)
        ordered_ids = requested + [cid for cid in existing_ids if cid not in requested_set]

        conn.executemany(
            "UPDATE charts SET position = ? WHERE id = ? AND dashboard_id = ? AND user_id = ?",
            [(position, cid, dash["id"], user_id) for position, cid in enumerate(ordered_ids)],
        )
    return ordered_ids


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
            f"{_CHART_SELECT} WHERE c.id = ? AND c.user_id = ?",
            (chart_id, user_id),
        ).fetchone()
    return _serialize_chart_row(row) if row else None


def update_chart_data(user_id: int, chart_id: int, data: list[dict[str, Any]]) -> dict[str, Any] | None:
    with get_app_conn() as conn:
        cur = conn.execute(
            "UPDATE charts SET data_json = ? WHERE id = ? AND user_id = ?",
            (json.dumps(data), chart_id, user_id),
        )
        if cur.rowcount == 0:
            return None
        row = conn.execute(
            f"{_CHART_SELECT} WHERE c.id = ? AND c.user_id = ?",
            (chart_id, user_id),
        ).fetchone()
    return _serialize_chart_row(row)
