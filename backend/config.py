import os
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

APP_DB_PATH = Path(os.getenv("APP_DB_PATH") or (BASE_DIR / "app.db"))
MARKET_DB_PATH = Path(os.getenv("MARKET_DB_PATH") or (BASE_DIR / "market.db"))
CSV_PATH = Path(os.getenv("CSV_PATH") or (BASE_DIR / "sp500_5yr.csv"))
PROMPT_PATH = BASE_DIR / "prompt.md"

_static_dir_env = os.getenv("STATIC_DIR", "").strip()
STATIC_DIR = Path(_static_dir_env) if _static_dir_env else None

ChartType = Literal["line", "area", "bar", "horizontal_bar", "scatter", "pie"]
ALLOWED_CHART_TYPES: tuple[str, ...] = ("line", "area", "bar", "horizontal_bar", "scatter", "pie")

GRID_COLS = 12
GRID_DEFAULT_W = 6
GRID_DEFAULT_H = 8
GRID_MAX_H = 24
GRID_MAX_Y = 500
CHART_MIN_SIZES: dict[str, tuple[int, int]] = {
    "line": (4, 5),
    "area": (4, 5),
    "bar": (4, 5),
    "horizontal_bar": (4, 6),
    "scatter": (4, 5),
    "pie": (3, 5),
}

LLM_API_KEY = os.getenv("GEMINI_API_KEY") or os.getenv("LLM_API_KEY", "")
LLM_BASE_URL = os.getenv("LLM_BASE_URL") or "https://generativelanguage.googleapis.com/v1beta/openai/"
LLM_MODEL = os.getenv("LLM_MODEL") or "gemini-3.8-flash"

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET", "")
GOOGLE_REDIRECT_URI = os.getenv("GOOGLE_REDIRECT_URI") or "http://localhost:5173/api/auth/google/callback"

SESSION_SECRET = os.getenv("SESSION_SECRET", "")
FRONTEND_URL = (os.getenv("FRONTEND_URL") or "http://localhost:5173").rstrip("/")
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"
