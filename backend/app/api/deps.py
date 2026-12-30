"""Shared FastAPI dependencies (auth, database session)."""

from __future__ import annotations

import logging
import uuid

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_session
from app.core.security import decode_supabase_token
from app.models.user import User

logger = logging.getLogger(__name__)
_bearer_scheme = HTTPBearer()


async def get_db() -> AsyncSession:  # type: ignore[misc]
    """Yield an async database session."""
    async for session in get_session():
        yield session


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Validate Supabase JWT, auto-provision public.users row if new.

    Flow:
        1. Decode Supabase JWT → extract ``sub`` (auth.users UUID).
        2. Look up ``public.users`` by ``supabase_auth_id``.
        3. If no row exists, create one (set auth_provider from token).
        4. Return the User ORM instance.
    """
    payload = decode_supabase_token(credentials.credentials)
    if payload is None:
        logger.warning("Auth failed: invalid or expired Supabase token")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )

    sub = payload.get("sub")
    if not sub:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token missing subject",
        )

    try:
        auth_user_id = uuid.UUID(sub)
    except ValueError:
        logger.warning("Auth failed: malformed token subject: %s", sub)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Malformed token subject",
        )

    # Look up by supabase_auth_id
    stmt = select(User).where(User.supabase_auth_id == auth_user_id)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if user is None:
        # Auto-provision: create a public.users row for this Supabase auth user
        is_anonymous = payload.get("is_anonymous", False)
        auth_provider = "anonymous" if is_anonymous else "google"
        user = User(
            supabase_auth_id=auth_user_id,
            auth_provider=auth_provider,
        )
        db.add(user)
        await db.flush()
        logger.info(
            "Auto-provisioned user: id=%s, supabase_auth_id=%s, provider=%s",
            user.id, auth_user_id, auth_provider,
        )

    return user
