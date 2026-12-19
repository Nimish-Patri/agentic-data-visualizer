import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import auth
import config
import db
import main


class BackendTestCase(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        tmp = Path(self.tmpdir.name)
        self.orig_app_db = config.APP_DB_PATH
        self.orig_market_db = config.MARKET_DB_PATH
        self.orig_secret = config.SESSION_SECRET

        config.APP_DB_PATH = tmp / "app.db"
        config.MARKET_DB_PATH = tmp / "market.db"
        config.SESSION_SECRET = "test-session-secret-0123456789abcdef"
        db._market_summary_cache = None
        db._market_summary_path = None

        db.init_app_db()
        conn = sqlite3.connect(config.MARKET_DB_PATH)
        conn.execute(
            "CREATE TABLE prices (date TEXT, open REAL, high REAL, low REAL, close REAL, volume INTEGER, ticker TEXT)"
        )
        rows = [
            (f"2017-01-{day:02d}", 100.0 + day, 102.0 + day, 99.0 + day, 101.0 + day, 1000 * day, "AAPL")
            for day in range(1, 21)
        ] + [
            (f"2017-01-{day:02d}", 50.0 + day, 52.0 + day, 49.0 + day, 51.0 + day, 2000 * day, "MSFT")
            for day in range(1, 11)
        ]
        conn.executemany("INSERT INTO prices VALUES (?, ?, ?, ?, ?, ?, ?)", rows)
        conn.commit()
        conn.close()

        self.client = TestClient(main.app)

    def tearDown(self):
        config.APP_DB_PATH = self.orig_app_db
        config.MARKET_DB_PATH = self.orig_market_db
        config.SESSION_SECRET = self.orig_secret
        db._market_summary_cache = None
        db._market_summary_path = None
        self.tmpdir.cleanup()

    def _client_for(self, google_sub: str, email: str) -> TestClient:
        user = db.upsert_user(google_sub, email, email.split("@")[0], None)
        return TestClient(main.app, cookies={"session": auth.create_session_token(user["id"])})

    def test_readonly_sql_allows_select_group_order_with_and_truncates(self):
        res = db.run_readonly_sql(
            "SELECT ticker, ROUND(AVG(close), 2) AS avg_close FROM prices GROUP BY ticker ORDER BY avg_close DESC;"
        )
        self.assertEqual(res["columns"], ["ticker", "avg_close"])
        self.assertEqual(len(res["rows"]), 2)
        self.assertEqual(res["rows"][0]["ticker"], "AAPL")
        self.assertFalse(res["truncated"])

        cte_res = db.run_readonly_sql(
            "WITH top_days AS (SELECT date, close FROM prices WHERE ticker = 'AAPL' ORDER BY close DESC) SELECT * FROM top_days",
            max_rows=5,
        )
        self.assertEqual(len(cte_res["rows"]), 5)
        self.assertTrue(cte_res["truncated"])

    def test_readonly_sql_rejects_unsafe_statements(self):
        bad_queries = [
            "",
            "   ",
            "INSERT INTO prices (ticker) VALUES ('BAD')",
            "UPDATE prices SET close = 0",
            "DELETE FROM prices",
            "DROP TABLE prices",
            "PRAGMA table_info(prices)",
            "ATTACH DATABASE 'evil.db' AS evil",
            "SELECT * FROM prices; DROP TABLE prices",
            "SELECT * FROM prices; SELECT 1",
        ]
        for query in bad_queries:
            with self.subTest(query=query):
                with self.assertRaises((ValueError, sqlite3.Error)):
                    db.run_readonly_sql(query)

    def test_protected_routes_require_auth(self):
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)
        self.assertEqual(self.client.get("/api/schema").status_code, 401)
        self.assertEqual(self.client.get("/api/dashboards").status_code, 401)
        self.assertEqual(self.client.post("/api/dashboards", json={"title": "Test"}).status_code, 401)
        self.assertEqual(self.client.post("/api/query", json={"sql_query": "SELECT 1"}).status_code, 401)

    def test_dashboard_crud_and_user_isolation(self):
        client_a = self._client_for("sub-a", "a@example.com")
        client_b = self._client_for("sub-b", "b@example.com")

        create_resp = client_a.post("/api/dashboards", json={"title": "User A Board"})
        self.assertEqual(create_resp.status_code, 201)
        board_id = create_resp.json()["id"]

        list_a = client_a.get("/api/dashboards")
        self.assertEqual(list_a.status_code, 200)
        self.assertEqual(len(list_a.json()), 1)

        list_b = client_b.get("/api/dashboards")
        self.assertEqual(list_b.status_code, 200)
        self.assertEqual(len(list_b.json()), 0)

        # User B cannot view, rename, delete, or add charts to User A's dashboard.
        self.assertEqual(client_b.get(f"/api/dashboards/{board_id}").status_code, 404)
        self.assertEqual(
            client_b.patch(f"/api/dashboards/{board_id}", json={"title": "Hijack"}).status_code,
            404,
        )
        self.assertEqual(client_b.delete(f"/api/dashboards/{board_id}").status_code, 404)
        chart_payload = {
            "title": "AAPL Close",
            "chart_type": "line",
            "x_key": "date",
            "y_key": "close",
            "sql_query": "SELECT date, close FROM prices WHERE ticker = 'AAPL' LIMIT 5",
            "explanation": "AAPL closing prices",
            "data": [{"date": "2017-01-01", "close": 102.0}],
        }
        self.assertEqual(
            client_b.post(f"/api/dashboards/{board_id}/charts", json=chart_payload).status_code,
            404,
        )

        # User A can rename, add a chart, refresh it, and delete the dashboard.
        rename_a = client_a.patch(f"/api/dashboards/{board_id}", json={"title": "Renamed"})
        self.assertEqual(rename_a.status_code, 200)
        self.assertEqual(rename_a.json()["title"], "Renamed")

        chart_a = client_a.post(f"/api/dashboards/{board_id}/charts", json=chart_payload)
        self.assertEqual(chart_a.status_code, 201)
        self.assertEqual(chart_a.json()["dashboard_id"], board_id)
        chart_id = chart_a.json()["id"]

        # Public ID must be opaque (not a sequential integer), and malformed/integer IDs return 404.
        self.assertTrue(db.is_valid_public_id(board_id))
        self.assertFalse(board_id.isdigit())
        self.assertEqual(client_a.get("/api/dashboards/1").status_code, 404)
        self.assertEqual(client_a.get("/api/dashboards/not-a-valid-id!").status_code, 404)

        refresh_b = client_b.post(f"/api/charts/{chart_id}/refresh")
        self.assertEqual(refresh_b.status_code, 404)

        refresh_a = client_a.post(f"/api/charts/{chart_id}/refresh")
        self.assertEqual(refresh_a.status_code, 200)
        self.assertEqual(len(refresh_a.json()["data"]), 5)

        del_a = client_a.delete(f"/api/dashboards/{board_id}")
        self.assertEqual(del_a.status_code, 200)
        self.assertEqual(client_a.get(f"/api/dashboards/{board_id}").status_code, 404)

    def test_dashboard_description_persistence_and_legacy_migration(self):
        legacy_db = Path(self.tmpdir.name) / "legacy.db"
        orig_path = config.APP_DB_PATH
        try:
            conn = sqlite3.connect(legacy_db)
            conn.executescript(
                """
                CREATE TABLE users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    google_sub TEXT UNIQUE NOT NULL,
                    email TEXT NOT NULL,
                    name TEXT,
                    picture_url TEXT,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE dashboards (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    title TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                INSERT INTO users (google_sub, email, name, created_at)
                    VALUES ('legacy-sub', 'legacy@example.com', 'Legacy', '2026-01-01T00:00:00+00:00');
                INSERT INTO dashboards (user_id, title, created_at)
                    VALUES (1, 'Old Board', '2026-01-01T00:00:00+00:00');
                """
            )
            conn.commit()
            conn.close()

            config.APP_DB_PATH = legacy_db
            db.init_app_db()

            boards = db.list_dashboards(1)
            self.assertEqual(len(boards), 1)
            self.assertEqual(boards[0]["title"], "Old Board")
            self.assertEqual(boards[0]["description"], "")
            self.assertTrue(boards[0]["is_owner"])
            self.assertTrue(db.is_valid_public_id(boards[0]["id"]))
            self.assertNotEqual(str(boards[0]["id"]), "1")

            updated = db.rename_dashboard(1, boards[0]["id"], "Old Board", "Updated summary")
            self.assertEqual(updated["description"], "Updated summary")
            # Omitting description preserves existing value.
            renamed_only = db.rename_dashboard(1, boards[0]["id"], "New Title")
            self.assertEqual(renamed_only["title"], "New Title")
            self.assertEqual(renamed_only["description"], "Updated summary")
        finally:
            config.APP_DB_PATH = orig_path

    def test_sanitize_next_path_prevents_open_redirects(self):
        self.assertEqual(
            auth.sanitize_next_path("/dashboards/abc123def456_ghi789"),
            "/dashboards/abc123def456_ghi789",
        )
        self.assertEqual(
            auth.sanitize_next_path("/dashboards/abc123def456_ghi789/add"),
            "/dashboards/abc123def456_ghi789/add",
        )
        bad_paths = [
            None,
            "",
            "https://evil.com",
            "http://evil.com/dashboards",
            "//evil.com",
            "//evil.com/dashboards",
            "/\\evil.com",
            "dashboards/abc",
            "/login",
            "/login?next=/dashboards",
            "/api/auth/me",
            "/dashboards\r\nSet-Cookie: bad=1",
        ]
        for raw in bad_paths:
            with self.subTest(raw=raw):
                self.assertIsNone(auth.sanitize_next_path(raw))

    def test_dashboard_sharing_and_view_only_permissions(self):
        client_a = self._client_for("sub-owner", "owner@example.com")
        client_b = self._client_for("sub-viewer", "viewer@example.com")
        client_c = self._client_for("sub-other", "other@example.com")
        viewer = db.get_user_by_email("viewer@example.com")

        created = client_a.post(
            "/api/dashboards",
            json={"title": "Q4 Tech", "description": "Mega-cap tracking"},
        )
        self.assertEqual(created.status_code, 201)
        board_id = created.json()["id"]
        self.assertEqual(created.json()["description"], "Mega-cap tracking")
        self.assertTrue(created.json()["is_owner"])
        self.assertEqual(created.json()["access"], "owner")
        self.assertEqual(created.json()["share_count"], 0)

        chart_payload = {
            "title": "AAPL Close",
            "chart_type": "line",
            "x_key": "date",
            "y_key": "close",
            "sql_query": "SELECT date, close FROM prices WHERE ticker = 'AAPL' LIMIT 5",
            "explanation": "AAPL closing prices",
            "data": [{"date": "2017-01-01", "close": 102.0}],
        }
        chart_resp = client_a.post(f"/api/dashboards/{board_id}/charts", json=chart_payload)
        self.assertEqual(chart_resp.status_code, 201)
        chart_id = chart_resp.json()["id"]

        # Validation checks
        self.assertEqual(
            client_a.post(f"/api/dashboards/{board_id}/shares", json={"email": "not-an-email"}).status_code,
            400,
        )
        self.assertEqual(
            client_a.post(f"/api/dashboards/{board_id}/shares", json={"email": "owner@example.com"}).status_code,
            400,
        )
        self.assertEqual(
            client_a.post(f"/api/dashboards/{board_id}/shares", json={"email": "nobody@example.com"}).status_code,
            404,
        )

        # Share with B (case-insensitive email) and C
        share_b = client_a.post(
            f"/api/dashboards/{board_id}/shares",
            json={"email": "VIEWER@EXAMPLE.COM"},
        )
        self.assertEqual(share_b.status_code, 201)
        self.assertEqual(share_b.json()["email"], "viewer@example.com")

        # Duplicate share rejected
        self.assertEqual(
            client_a.post(f"/api/dashboards/{board_id}/shares", json={"email": "viewer@example.com"}).status_code,
            409,
        )

        # Owner sees share_count = 1 and share list
        self.assertEqual(client_a.get("/api/dashboards").json()[0]["share_count"], 1)
        self.assertEqual(len(client_a.get(f"/api/dashboards/{board_id}/shares").json()), 1)

        # Unrelated user C still gets 404 everywhere
        self.assertEqual(client_c.get(f"/api/dashboards/{board_id}").status_code, 404)
        self.assertEqual(client_c.get(f"/api/dashboards/{board_id}/shares").status_code, 404)
        self.assertEqual(
            client_c.post(f"/api/dashboards/{board_id}/shares", json={"email": "viewer@example.com"}).status_code,
            404,
        )

        # Share with C too, verify viewer B does NOT see share_count of others
        self.assertEqual(
            client_a.post(f"/api/dashboards/{board_id}/shares", json={"email": "other@example.com"}).status_code,
            201,
        )
        self.assertEqual(client_a.get(f"/api/dashboards/{board_id}").json()["share_count"], 2)

        list_b = client_b.get("/api/dashboards").json()
        self.assertEqual(len(list_b), 1)
        self.assertFalse(list_b[0]["is_owner"])
        self.assertEqual(list_b[0]["access"], "view")
        self.assertEqual(list_b[0]["description"], "Mega-cap tracking")
        self.assertEqual(list_b[0]["owner"]["email"], "owner@example.com")
        self.assertEqual(list_b[0]["chart_count"], 1)
        self.assertEqual(list_b[0]["share_count"], 0)

        detail_b = client_b.get(f"/api/dashboards/{board_id}")
        self.assertEqual(detail_b.status_code, 200)
        self.assertFalse(detail_b.json()["is_owner"])
        self.assertEqual(detail_b.json()["access"], "view")
        self.assertEqual(len(detail_b.json()["charts"]), 1)
        self.assertEqual(detail_b.json()["share_count"], 0)

        # Viewer B is strictly view-only (403 on every mutating / share-management route)
        self.assertEqual(
            client_b.patch(f"/api/dashboards/{board_id}", json={"title": "Edited"}).status_code,
            403,
        )
        self.assertEqual(client_b.delete(f"/api/dashboards/{board_id}").status_code, 403)
        self.assertEqual(
            client_b.post(f"/api/dashboards/{board_id}/charts", json=chart_payload).status_code,
            403,
        )
        self.assertEqual(client_b.delete(f"/api/charts/{chart_id}").status_code, 403)
        self.assertEqual(client_b.post(f"/api/charts/{chart_id}/refresh").status_code, 403)
        self.assertEqual(client_b.get(f"/api/dashboards/{board_id}/shares").status_code, 403)
        self.assertEqual(
            client_b.post(f"/api/dashboards/{board_id}/shares", json={"email": "owner@example.com"}).status_code,
            403,
        )
        self.assertEqual(
            client_b.delete(f"/api/dashboards/{board_id}/shares/{viewer['id']}").status_code,
            403,
        )

        # Owner revokes B's access -> B immediately gets 404 and disappears from list
        revoke = client_a.delete(f"/api/dashboards/{board_id}/shares/{viewer['id']}")
        self.assertEqual(revoke.status_code, 200)
        self.assertEqual(client_b.get(f"/api/dashboards/{board_id}").status_code, 404)
        self.assertEqual(client_b.get("/api/dashboards").json(), [])

        # Deleting dashboard cascades cleanly to remaining shares
        self.assertEqual(client_a.delete(f"/api/dashboards/{board_id}").status_code, 200)
        self.assertEqual(client_c.get(f"/api/dashboards/{board_id}").status_code, 404)
        with db.get_app_conn() as conn:
            remaining = conn.execute("SELECT COUNT(*) FROM dashboard_shares").fetchone()[0]
        self.assertEqual(remaining, 0)

    def test_health_endpoint(self):
        resp = self.client.get("/api/health")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json(), {"ok": True})

    def test_all_chart_types_and_legacy_charts_migration(self):
        legacy_db = Path(self.tmpdir.name) / "legacy_charts.db"
        orig_path = config.APP_DB_PATH
        try:
            conn = sqlite3.connect(legacy_db)
            conn.executescript(
                """
                CREATE TABLE users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    google_sub TEXT UNIQUE NOT NULL,
                    email TEXT NOT NULL,
                    name TEXT,
                    picture_url TEXT,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE dashboards (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    public_id TEXT UNIQUE NOT NULL,
                    user_id INTEGER NOT NULL,
                    title TEXT NOT NULL,
                    description TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL
                );
                CREATE TABLE charts (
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
                    created_at TEXT NOT NULL
                );
                INSERT INTO users (google_sub, email, name, created_at)
                    VALUES ('sub-mig', 'mig@example.com', 'Mig', '2026-01-01T00:00:00+00:00');
                INSERT INTO dashboards (public_id, user_id, title, description, created_at)
                    VALUES ('abcdefghijklmnop1234', 1, 'Mig Board', '', '2026-01-01T00:00:00+00:00');
                INSERT INTO charts (dashboard_id, user_id, title, chart_type, x_key, y_key, sql_query, explanation, data_json, created_at)
                    VALUES (1, 1, 'Old Line', 'line', 'date', 'close', 'SELECT 1', '', '[]', '2026-01-01T00:00:00+00:00');
                """
            )
            conn.commit()
            conn.close()

            config.APP_DB_PATH = legacy_db
            db.init_app_db()

            client = TestClient(main.app, cookies={"session": auth.create_session_token(1)})
            board = client.get("/api/dashboards/abcdefghijklmnop1234")
            self.assertEqual(board.status_code, 200)
            self.assertEqual(len(board.json()["charts"]), 1)
            self.assertEqual(board.json()["charts"][0]["title"], "Old Line")
            self.assertEqual(
                board.json()["charts"][0]["layout"],
                {"x": 0, "y": 0, "w": config.GRID_DEFAULT_W, "h": config.GRID_DEFAULT_H},
            )

            for chart_type in config.ALLOWED_CHART_TYPES:
                with self.subTest(chart_type=chart_type):
                    resp = client.post(
                        "/api/dashboards/abcdefghijklmnop1234/charts",
                        json={
                            "title": f"Chart {chart_type}",
                            "chart_type": chart_type,
                            "x_key": "date",
                            "y_key": "close",
                            "sql_query": "SELECT date, close FROM prices LIMIT 2",
                            "explanation": "",
                            "data": [{"date": "2017-01-01", "close": 100.0}],
                        },
                    )
                    self.assertEqual(resp.status_code, 201)
                    self.assertEqual(resp.json()["chart_type"], chart_type)

            invalid = client.post(
                "/api/dashboards/abcdefghijklmnop1234/charts",
                json={
                    "title": "Bad",
                    "chart_type": "radar",
                    "x_key": "date",
                    "y_key": "close",
                    "sql_query": "SELECT 1",
                    "data": [],
                },
            )
            self.assertEqual(invalid.status_code, 422)
        finally:
            config.APP_DB_PATH = orig_path

    def test_spa_serving_and_api_404(self):
        from fastapi import FastAPI

        static_dir = Path(self.tmpdir.name) / "static"
        assets_dir = static_dir / "assets"
        assets_dir.mkdir(parents=True)
        (static_dir / "index.html").write_text("<html>SPA</html>", encoding="utf-8")
        (assets_dir / "app.js").write_text("console.log('ok');", encoding="utf-8")

        spa_app = FastAPI()
        main._mount_frontend_spa(spa_app, static_dir)
        spa_client = TestClient(spa_app)

        self.assertEqual(spa_client.get("/dashboards/abc123").text, "<html>SPA</html>")
        self.assertEqual(spa_client.get("/assets/app.js").text, "console.log('ok');")
        self.assertEqual(spa_client.get("/api/does-not-exist").status_code, 404)
        self.assertEqual(spa_client.get("/../../etc/passwd").status_code, 200)
        self.assertEqual(spa_client.get("/../../etc/passwd").text, "<html>SPA</html>")

    def test_chart_reorder_update_and_permissions(self):
        owner = self._client_for("sub-owner-ord", "owner-ord@example.com")
        viewer = self._client_for("sub-viewer-ord", "viewer-ord@example.com")
        board_id = owner.post("/api/dashboards", json={"title": "Order Board"}).json()["id"]
        owner.post(f"/api/dashboards/{board_id}/shares", json={"email": "viewer-ord@example.com"})

        def add_chart(title: str) -> int:
            resp = owner.post(
                f"/api/dashboards/{board_id}/charts",
                json={
                    "title": title,
                    "chart_type": "line",
                    "x_key": "date",
                    "y_key": "close",
                    "sql_query": "SELECT date, close FROM prices LIMIT 2",
                    "explanation": f"Exp {title}",
                    "data": [{"date": "2017-01-01", "close": 100.0}],
                },
            )
            self.assertEqual(resp.status_code, 201)
            return resp.json()["id"]

        c1, c2, c3 = add_chart("First"), add_chart("Second"), add_chart("Third")

        # Initial order follows creation order.
        ids = [c["id"] for c in owner.get(f"/api/dashboards/{board_id}").json()["charts"]]
        self.assertEqual(ids, [c1, c2, c3])

        # Reorder persists cleanly.
        reorder = owner.put(
            f"/api/dashboards/{board_id}/charts/order",
            json={"chart_ids": [c3, c1, c2]},
        )
        self.assertEqual(reorder.status_code, 200)
        self.assertEqual(reorder.json()["chart_ids"], [c3, c1, c2])
        ids = [c["id"] for c in owner.get(f"/api/dashboards/{board_id}").json()["charts"]]
        self.assertEqual(ids, [c3, c1, c2])

        # Duplicates, unknown IDs, and omitted charts are handled cleanly.
        partial = owner.put(
            f"/api/dashboards/{board_id}/charts/order",
            json={"chart_ids": [c2, c2, 999999]},
        )
        self.assertEqual(partial.status_code, 200)
        self.assertEqual(partial.json()["chart_ids"], [c2, c3, c1])
        ids = [c["id"] for c in owner.get(f"/api/dashboards/{board_id}").json()["charts"]]
        self.assertEqual(ids, [c2, c3, c1])

        # Editing a chart in place persists changes and keeps its position.
        updated = owner.put(
            f"/api/charts/{c3}",
            json={
                "title": "Third Updated",
                "chart_type": "bar",
                "x_key": "date",
                "y_key": "close",
                "sql_query": "SELECT date, close FROM prices LIMIT 3",
                "explanation": "Updated explanation",
                "data": [{"date": "2017-01-02", "close": 102.0}],
            },
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(owner.get(f"/api/charts/{c3}").json()["title"], "Third Updated")
        charts_after = owner.get(f"/api/dashboards/{board_id}").json()["charts"]
        self.assertEqual([c["id"] for c in charts_after], [c2, c3, c1])
        self.assertEqual(charts_after[1]["chart_type"], "bar")

        # Newly created chart appends to the end after reordering.
        c4 = add_chart("Fourth")
        ids = [c["id"] for c in owner.get(f"/api/dashboards/{board_id}").json()["charts"]]
        self.assertEqual(ids, [c2, c3, c1, c4])

        # View-only user cannot reorder, fetch for edit, or update charts.
        self.assertEqual(
            viewer.put(f"/api/dashboards/{board_id}/charts/order", json={"chart_ids": [c1, c2]}).status_code,
            403,
        )
        self.assertEqual(viewer.get(f"/api/charts/{c1}").status_code, 403)
        self.assertEqual(
            viewer.put(
                f"/api/charts/{c1}",
                json={
                    "title": "Nope",
                    "chart_type": "line",
                    "x_key": "date",
                    "y_key": "close",
                    "sql_query": "SELECT 1",
                    "data": [],
                },
            ).status_code,
            403,
        )

    def test_dashboard_layout_persistence_bounds_minimums_and_overlap_prevention(self):
        owner = self._client_for("sub-owner-lay", "owner-lay@example.com")
        viewer = self._client_for("sub-viewer-lay", "viewer-lay@example.com")
        stranger = self._client_for("sub-stranger-lay", "stranger-lay@example.com")
        board_id = owner.post("/api/dashboards", json={"title": "Layout Board"}).json()["id"]
        owner.post(f"/api/dashboards/{board_id}/shares", json={"email": "viewer-lay@example.com"})

        def add_chart(title: str, chart_type: str) -> int:
            resp = owner.post(
                f"/api/dashboards/{board_id}/charts",
                json={
                    "title": title,
                    "chart_type": chart_type,
                    "x_key": "date",
                    "y_key": "close",
                    "sql_query": "SELECT date, close FROM prices LIMIT 2",
                    "explanation": "",
                    "data": [{"date": "2017-01-01", "close": 100.0}],
                },
            )
            self.assertEqual(resp.status_code, 201)
            return resp.json()["id"]

        def assert_layout_invariants(charts: list[dict]):
            for i, a in enumerate(charts):
                lay = a["layout"]
                min_w, min_h = db.get_chart_min_size(a["chart_type"])
                self.assertGreaterEqual(lay["x"], 0)
                self.assertGreaterEqual(lay["y"], 0)
                self.assertGreaterEqual(lay["w"], min_w)
                self.assertLessEqual(lay["w"], config.GRID_COLS)
                self.assertGreaterEqual(lay["h"], min_h)
                self.assertLessEqual(lay["h"], config.GRID_MAX_H)
                self.assertLessEqual(lay["x"] + lay["w"], config.GRID_COLS)
                for b in charts[i + 1 :]:
                    self.assertFalse(db._rects_overlap(lay, b["layout"]))

        c_pie = add_chart("Pie", "pie")
        c_line = add_chart("Line", "line")
        c_hbar = add_chart("HBar", "horizontal_bar")

        initial = owner.get(f"/api/dashboards/{board_id}").json()["charts"]
        assert_layout_invariants(initial)
        self.assertEqual(initial[0]["layout"], {"x": 0, "y": 0, "w": 6, "h": 8})
        self.assertEqual(initial[1]["layout"], {"x": 6, "y": 0, "w": 6, "h": 8})
        self.assertEqual(initial[2]["layout"], {"x": 0, "y": 8, "w": 6, "h": 8})

        # Valid custom resize persists for both owner and shared viewer.
        save = owner.put(
            f"/api/dashboards/{board_id}/layout",
            json={
                "items": [
                    {"chart_id": c_pie, "x": 0, "y": 0, "w": 3, "h": 5},
                    {"chart_id": c_line, "x": 3, "y": 0, "w": 9, "h": 7},
                    {"chart_id": c_hbar, "x": 0, "y": 7, "w": 12, "h": 6},
                ]
            },
        )
        self.assertEqual(save.status_code, 200)
        owner_charts = owner.get(f"/api/dashboards/{board_id}").json()["charts"]
        viewer_charts = viewer.get(f"/api/dashboards/{board_id}").json()["charts"]
        assert_layout_invariants(owner_charts)
        self.assertEqual(
            {c["id"]: c["layout"] for c in owner_charts},
            {
                c_pie: {"x": 0, "y": 0, "w": 3, "h": 5},
                c_line: {"x": 3, "y": 0, "w": 9, "h": 7},
                c_hbar: {"x": 0, "y": 7, "w": 12, "h": 6},
            },
        )
        self.assertEqual(
            {c["id"]: c["layout"] for c in viewer_charts},
            {c["id"]: c["layout"] for c in owner_charts},
        )

        # Under-minimum, out-of-bounds, and colliding payloads are strictly normalized.
        malformed = owner.put(
            f"/api/dashboards/{board_id}/layout",
            json={
                "items": [
                    {"chart_id": c_pie, "x": -5, "y": -10, "w": 1, "h": 1},
                    {"chart_id": c_line, "x": 11, "y": 0, "w": 2, "h": 2},
                    {"chart_id": c_hbar, "x": 0, "y": 0, "w": 50, "h": 999},
                    {"chart_id": 999999, "x": 0, "y": 0, "w": 6, "h": 8},
                ]
            },
        )
        self.assertEqual(malformed.status_code, 200)
        normalized_charts = owner.get(f"/api/dashboards/{board_id}").json()["charts"]
        assert_layout_invariants(normalized_charts)
        by_id = {c["id"]: c["layout"] for c in normalized_charts}
        self.assertEqual((by_id[c_pie]["w"], by_id[c_pie]["h"]), (3, 5))
        self.assertEqual((by_id[c_line]["w"], by_id[c_line]["h"]), (4, 5))
        self.assertEqual((by_id[c_hbar]["w"], by_id[c_hbar]["h"]), (12, config.GRID_MAX_H))

        # Switching pie (3x5) side-by-side with line (9x5) to horizontal_bar (min 4x6)
        # automatically enforces the stricter minimum and prevents overlap.
        owner.put(
            f"/api/dashboards/{board_id}/layout",
            json={
                "items": [
                    {"chart_id": c_pie, "x": 0, "y": 0, "w": 3, "h": 5},
                    {"chart_id": c_line, "x": 3, "y": 0, "w": 9, "h": 5},
                    {"chart_id": c_hbar, "x": 0, "y": 5, "w": 12, "h": 6},
                ]
            },
        )
        changed = owner.put(
            f"/api/charts/{c_pie}",
            json={
                "title": "Now HBar",
                "chart_type": "horizontal_bar",
                "x_key": "date",
                "y_key": "close",
                "sql_query": "SELECT date, close FROM prices LIMIT 2",
                "explanation": "",
                "data": [{"date": "2017-01-01", "close": 100.0}],
            },
        )
        self.assertEqual(changed.status_code, 200)
        after_type_change = owner.get(f"/api/dashboards/{board_id}").json()["charts"]
        assert_layout_invariants(after_type_change)

        # Partial payload preserves omitted charts without overlaps.
        partial = owner.put(
            f"/api/dashboards/{board_id}/layout",
            json={"items": [{"chart_id": c_line, "x": 0, "y": 0, "w": 6, "h": 6}]},
        )
        self.assertEqual(partial.status_code, 200)
        assert_layout_invariants(owner.get(f"/api/dashboards/{board_id}").json()["charts"])

        # Permissions: view-only gets 403, stranger gets 404.
        self.assertEqual(
            viewer.put(
                f"/api/dashboards/{board_id}/layout",
                json={"items": [{"chart_id": c_line, "x": 0, "y": 0, "w": 6, "h": 6}]},
            ).status_code,
            403,
        )
        self.assertEqual(
            stranger.put(
                f"/api/dashboards/{board_id}/layout",
                json={"items": [{"chart_id": c_line, "x": 0, "y": 0, "w": 6, "h": 6}]},
            ).status_code,
            404,
        )

    def test_dashboard_updated_at_tracking(self):
        client = self._client_for("sub-ts", "ts@example.com")

        # Fresh dashboard has updated_at = None.
        created = client.post("/api/dashboards", json={"title": "Fresh Board", "description": "Init"})
        self.assertEqual(created.status_code, 201)
        board = created.json()
        board_id = board["id"]
        self.assertIsNone(board["updated_at"])

        # Saving identical title and description does not mark it edited.
        noop = client.patch(f"/api/dashboards/{board_id}", json={"title": "Fresh Board", "description": "Init"})
        self.assertEqual(noop.status_code, 200)
        self.assertIsNone(noop.json()["updated_at"])

        # Updating description marks it edited.
        renamed = client.patch(f"/api/dashboards/{board_id}", json={"title": "Fresh Board", "description": "Updated"})
        self.assertEqual(renamed.status_code, 200)
        self.assertIsNotNone(renamed.json()["updated_at"])

        # Reset updated_at to verify chart mutations also touch updated_at.
        def reset_updated_at():
            with db.get_app_conn() as conn:
                conn.execute("UPDATE dashboards SET updated_at = NULL WHERE public_id = ?", (board_id,))

        def get_updated_at():
            return client.get(f"/api/dashboards/{board_id}").json()["updated_at"]

        def add_chart(title):
            resp = client.post(
                f"/api/dashboards/{board_id}/charts",
                json={
                    "title": title,
                    "chart_type": "line",
                    "x_key": "date",
                    "y_key": "close",
                    "sql_query": "SELECT date, close FROM prices LIMIT 2",
                    "explanation": "",
                    "data": [{"date": "2017-01-01", "close": 100.0}],
                },
            )
            self.assertEqual(resp.status_code, 201)
            return resp.json()["id"]

        # Adding charts touches updated_at.
        reset_updated_at()
        c1 = add_chart("Chart 1")
        self.assertIsNotNone(get_updated_at())
        c2 = add_chart("Chart 2")

        # Updating a chart touches updated_at.
        reset_updated_at()
        upd = client.put(
            f"/api/charts/{c1}",
            json={
                "title": "Chart 1 Updated",
                "chart_type": "bar",
                "x_key": "date",
                "y_key": "close",
                "sql_query": "SELECT date, close FROM prices LIMIT 2",
                "explanation": "",
                "data": [{"date": "2017-01-01", "close": 100.0}],
            },
        )
        self.assertEqual(upd.status_code, 200)
        self.assertIsNotNone(get_updated_at())

        # No-op reorder does not touch updated_at; real reorder does.
        reset_updated_at()
        self.assertEqual(
            client.put(f"/api/dashboards/{board_id}/charts/order", json={"chart_ids": [c1, c2]}).status_code,
            200,
        )
        self.assertIsNone(get_updated_at())
        self.assertEqual(
            client.put(f"/api/dashboards/{board_id}/charts/order", json={"chart_ids": [c2, c1]}).status_code,
            200,
        )
        self.assertIsNotNone(get_updated_at())

        # Layout change touches updated_at; identical layout does not.
        current_charts = client.get(f"/api/dashboards/{board_id}").json()["charts"]
        current_items = [
            {"chart_id": c["id"], **c["layout"]}
            for c in current_charts
        ]
        reset_updated_at()
        self.assertEqual(
            client.put(f"/api/dashboards/{board_id}/layout", json={"items": current_items}).status_code,
            200,
        )
        self.assertIsNone(get_updated_at())

        resized_items = [
            {"chart_id": current_items[0]["chart_id"], "x": 0, "y": 0, "w": 12, "h": 6},
            current_items[1],
        ]
        self.assertEqual(
            client.put(f"/api/dashboards/{board_id}/layout", json={"items": resized_items}).status_code,
            200,
        )
        self.assertIsNotNone(get_updated_at())

        # Deleting a chart touches updated_at.
        reset_updated_at()
        self.assertEqual(client.delete(f"/api/charts/{c2}").status_code, 200)
        self.assertIsNotNone(get_updated_at())

    def test_dashboards_ordered_by_most_recently_opened(self):
        owner = self._client_for("sub-order-owner", "order-owner@example.com")
        viewer_user = db.upsert_user("sub-order-viewer", "order-viewer@example.com", "Viewer", None)
        viewer = TestClient(main.app, cookies={"session": auth.create_session_token(viewer_user["id"])})

        b1 = owner.post("/api/dashboards", json={"title": "First"}).json()["id"]
        b2 = owner.post("/api/dashboards", json={"title": "Second"}).json()["id"]
        b3 = owner.post("/api/dashboards", json={"title": "Third"}).json()["id"]

        # Unopened dashboards default to newest created first.
        self.assertEqual([d["id"] for d in owner.get("/api/dashboards").json()], [b3, b2, b1])

        # Opening an older dashboard moves it to the top without marking it edited.
        opened = owner.get(f"/api/dashboards/{b1}").json()
        self.assertIsNone(opened["updated_at"])
        self.assertEqual([d["id"] for d in owner.get("/api/dashboards").json()], [b1, b3, b2])

        # Re-opening another moves that one to the top.
        owner.get(f"/api/dashboards/{b2}")
        self.assertEqual([d["id"] for d in owner.get("/api/dashboards").json()], [b2, b1, b3])

        # View tracking is per user for shared dashboards.
        owner.post(f"/api/dashboards/{b3}/shares", json={"email": "order-viewer@example.com"})
        owner.post(f"/api/dashboards/{b1}/shares", json={"email": "order-viewer@example.com"})
        self.assertEqual([d["id"] for d in viewer.get("/api/dashboards").json()], [b3, b1])

        viewer.get(f"/api/dashboards/{b1}")
        self.assertEqual([d["id"] for d in viewer.get("/api/dashboards").json()], [b1, b3])
        # Owner's order is unaffected by viewer opening b1.
        self.assertEqual([d["id"] for d in owner.get("/api/dashboards").json()], [b2, b1, b3])

    def test_spa_index_injects_absolute_link_preview_meta(self):
        from fastapi import FastAPI

        static_dir = Path(self.tmpdir.name) / "static"
        static_dir.mkdir()
        (static_dir / "index.html").write_text(
            '<!doctype html><html><head>'
            '<meta property="og:title" content="Framespace" />'
            '<meta property="og:image" content="/og-image.png" />'
            '<meta name="twitter:image" content="/og-image.png" />'
            '</head><body></body></html>',
            encoding="utf-8",
        )
        (static_dir / "og-image.png").write_bytes(b"\x89PNG\r\n\x1a\n")

        spa_app = FastAPI()
        main._mount_frontend_spa(spa_app, static_dir)
        client = TestClient(spa_app)

        res = client.get(
            "/dashboards/abc123",
            headers={"X-Forwarded-Proto": "https", "X-Forwarded-Host": "framespace.example.com"},
        )
        self.assertEqual(res.status_code, 200)
        self.assertIn('property="og:image" content="https://framespace.example.com/og-image.png"', res.text)
        self.assertIn('name="twitter:image" content="https://framespace.example.com/og-image.png"', res.text)
        self.assertIn('property="og:url" content="https://framespace.example.com/dashboards/abc123"', res.text)

        # Static image file is served directly without rewriting.
        img_res = client.get("/og-image.png")
        self.assertEqual(img_res.status_code, 200)
        self.assertEqual(img_res.content, b"\x89PNG\r\n\x1a\n")

        # Invalid forwarded host falls back to configured FRONTEND_URL.
        bad_res = client.get(
            '/"onclick="alert(1)',
            headers={"X-Forwarded-Proto": "javascript", "X-Forwarded-Host": "evil.com/path"},
        )
        self.assertEqual(bad_res.status_code, 200)
        self.assertIn(f'content="{config.FRONTEND_URL}/og-image.png"', bad_res.text)
        self.assertNotIn('"onclick="', bad_res.text)


if __name__ == "__main__":
    unittest.main()
