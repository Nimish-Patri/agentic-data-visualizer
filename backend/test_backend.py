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
        chart_id = chart_a.json()["id"]

        refresh_b = client_b.post(f"/api/charts/{chart_id}/refresh")
        self.assertEqual(refresh_b.status_code, 404)

        refresh_a = client_a.post(f"/api/charts/{chart_id}/refresh")
        self.assertEqual(refresh_a.status_code, 200)
        self.assertEqual(len(refresh_a.json()["data"]), 5)

        del_a = client_a.delete(f"/api/dashboards/{board_id}")
        self.assertEqual(del_a.status_code, 200)
        self.assertEqual(client_a.get(f"/api/dashboards/{board_id}").status_code, 404)


if __name__ == "__main__":
    unittest.main()
