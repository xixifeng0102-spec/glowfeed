"""Supabase JWT validation utilities."""

from __future__ import annotations

import logging

import httpx
from jose import JWTError, jwt

from app.core.config import settings

logger = logging.getLogger(__name__)

# In-memory cache for Supabase JWKS (fetched once on first token validation)
_jwks_cache: dict | None = None


def _get_jwks() -> dict:
    """Fetch and cache the JWKS from the Supabase project."""
    global _jwks_cache
    if _jwks_cache is not None:
        return _jwks_cache

    url = f"{settings.SUPABASE_URL}/auth/v1/.well-known/jwks.json"
    resp = httpx.get(url, timeout=10)
    resp.raise_for_status()
    _jwks_cache = resp.json()
    return _jwks_cache


def decode_supabase_token(token: str) -> dict | None:
    """Decode and validate a Supabase JWT.

    Supports ES256 (asymmetric, via JWKS) and HS256 (legacy secret).
    Returns the full payload dict on success (containing ``sub``, ``role``,
    ``is_anonymous``, etc.), or ``None`` on any validation failure.
    """
    # Try ES256 via JWKS first (cloud Supabase default)
    try:
        header = jwt.get_unverified_header(token)
        kid = header.get("kid")
        if kid:
            jwks = _get_jwks()
            for key_data in jwks.get("keys", []):
                if key_data["kid"] == kid:
                    return jwt.decode(
                        token,
                        key_data,
                        algorithms=["ES256"],
                        options={"verify_aud": False},
                    )
    except (JWTError, httpx.HTTPError, KeyError):
        logger.debug("ES256 verification failed, trying HS256 fallback")

    # Fall back to HS256 with legacy JWT secret
    if settings.SUPABASE_JWT_SECRET:
        try:
            return jwt.decode(
                token,
                settings.SUPABASE_JWT_SECRET,
                algorithms=["HS256"],
                options={"verify_aud": False},
            )
        except JWTError:
            pass

    return None
