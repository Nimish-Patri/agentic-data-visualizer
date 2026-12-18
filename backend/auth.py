import hmac
import secrets
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode

import httpx
import jwt
from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from fastapi.responses import RedirectResponse

import config
import db

router = APIRouter(prefix="/api/auth", tags=["auth"])

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo"
SESSION_MAX_AGE = 7 * 24 * 60 * 60


def create_session_token(user_id: int) -> str:
    if not config.SESSION_SECRET:
        raise HTTPException(status_code=500, detail="SESSION_SECRET is not configured.")
    exp = datetime.now(timezone.utc) + timedelta(days=7)
    return jwt.encode({"sub": str(user_id), "exp": exp}, config.SESSION_SECRET, algorithm="HS256")


def get_current_user(session: str | None = Cookie(default=None)) -> dict:
    if not session or not config.SESSION_SECRET:
        raise HTTPException(status_code=401, detail="Authentication required.")
    try:
        payload = jwt.decode(session, config.SESSION_SECRET, algorithms=["HS256"])
        user_id = int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid or expired session.")
    user = db.get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=401, detail="User not found.")
    return user


def sanitize_next_path(raw: str | None) -> str | None:
    """Allow only safe same-origin relative paths for post-login redirects."""
    if not raw or not isinstance(raw, str):
        return None
    if len(raw) > 512:
        return None
    if not raw.startswith("/") or raw.startswith("//") or "\\" in raw:
        return None
    if any(ord(ch) < 32 or ord(ch) == 127 for ch in raw):
        return None
    path_only = raw.split("?", 1)[0].split("#", 1)[0]
    if path_only in ("/login", "/api") or path_only.startswith("/api/"):
        return None
    return raw


@router.get("/google/login")
def google_login(next: str | None = None):
    if not config.GOOGLE_CLIENT_ID or not config.GOOGLE_CLIENT_SECRET:
        raise HTTPException(status_code=500, detail="Google OAuth is not configured.")
    state = secrets.token_urlsafe(32)
    params = urlencode(
        {
            "client_id": config.GOOGLE_CLIENT_ID,
            "redirect_uri": config.GOOGLE_REDIRECT_URI,
            "response_type": "code",
            "scope": "openid email profile",
            "state": state,
        }
    )
    response = RedirectResponse(url=f"{GOOGLE_AUTH_URL}?{params}", status_code=302)
    response.set_cookie(
        key="oauth_state",
        value=state,
        max_age=300,
        httponly=True,
        samesite="lax",
        secure=config.COOKIE_SECURE,
        path="/",
    )
    safe_next = sanitize_next_path(next)
    if safe_next:
        response.set_cookie(
            key="oauth_next",
            value=safe_next,
            max_age=300,
            httponly=True,
            samesite="lax",
            secure=config.COOKIE_SECURE,
            path="/",
        )
    else:
        response.delete_cookie(key="oauth_next", path="/")
    return response


@router.get("/google/callback")
async def google_callback(
    code: str | None = None,
    state: str | None = None,
    oauth_state: str | None = Cookie(default=None),
    oauth_next: str | None = Cookie(default=None),
):
    if not code or not state or not oauth_state or not hmac.compare_digest(state, oauth_state):
        raise HTTPException(status_code=400, detail="Invalid OAuth state or missing code.")

    async with httpx.AsyncClient(timeout=10.0) as client:
        token_resp = await client.post(
            GOOGLE_TOKEN_URL,
            data={
                "code": code,
                "client_id": config.GOOGLE_CLIENT_ID,
                "client_secret": config.GOOGLE_CLIENT_SECRET,
                "redirect_uri": config.GOOGLE_REDIRECT_URI,
                "grant_type": "authorization_code",
            },
        )
        if token_resp.status_code != 200:
            raise HTTPException(status_code=400, detail="Failed to exchange authorization code.")
        access_token = token_resp.json().get("access_token")
        if not access_token:
            raise HTTPException(status_code=400, detail="Missing access token from Google.")

        userinfo_resp = await client.get(
            GOOGLE_USERINFO_URL,
            headers={"Authorization": f"Bearer {access_token}"},
        )
        if userinfo_resp.status_code != 200:
            raise HTTPException(status_code=400, detail="Failed to fetch Google user profile.")
        profile = userinfo_resp.json()

    google_sub = profile.get("sub")
    email = profile.get("email")
    if not google_sub or not email:
        raise HTTPException(status_code=400, detail="Incomplete user profile from Google.")

    user = db.upsert_user(
        google_sub=google_sub,
        email=email,
        name=profile.get("name"),
        picture_url=profile.get("picture"),
    )
    token = create_session_token(user["id"])

    safe_next = sanitize_next_path(oauth_next)
    redirect_target = f"{config.FRONTEND_URL}{safe_next}" if safe_next else config.FRONTEND_URL
    response = RedirectResponse(url=redirect_target, status_code=302)
    response.delete_cookie(key="oauth_state", path="/")
    response.delete_cookie(key="oauth_next", path="/")
    response.set_cookie(
        key="session",
        value=token,
        max_age=SESSION_MAX_AGE,
        httponly=True,
        samesite="lax",
        secure=config.COOKIE_SECURE,
        path="/",
    )
    return response


@router.get("/me")
def get_me(user: dict = Depends(get_current_user)):
    return user


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(key="session", path="/")
    return {"ok": True}
