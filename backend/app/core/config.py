"""Application configuration loaded from environment variables via pydantic-settings."""

from __future__ import annotations

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Central configuration object.

    Values are read from environment variables or from ``../local.env``
    relative to *this* file (i.e. ``backend/local.env``).
    """

    model_config = SettingsConfigDict(
        env_file="../local.env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # -- Database --------------------------------------------------------
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:54322/postgres"

    # -- Supabase --------------------------------------------------------
    SUPABASE_URL: str = ""
    SUPABASE_ANON_KEY: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_JWT_SECRET: str = ""

    # -- External APIs ---------------------------------------------------
    OPENAI_API_KEY: str = ""
    NEWS_API_KEY: str = ""

    # -- JWT / Auth ------------------------------------------------------
    JWT_SECRET: str = "change-me-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRATION_MINUTES: int = 60 * 24 * 30  # 30 days

    # -- Feed filtering defaults -----------------------------------------
    POLITICS_INTENSITY_THRESHOLD: float = 0.20
    POSITIVITY_SCORE_THRESHOLD: float = 0.70

    @model_validator(mode="after")
    def _ensure_asyncpg_dialect(self) -> "Settings":
        """Ensure DATABASE_URL uses the ``postgresql+asyncpg`` dialect.

        The local.env file typically contains ``postgresql://...`` which
        SQLAlchemy interprets as psycopg2.  We transparently rewrite it
        so the async engine works correctly.
        """
        url = self.DATABASE_URL
        if url.startswith("postgresql://"):
            self.DATABASE_URL = url.replace(
                "postgresql://", "postgresql+asyncpg://", 1
            )
        return self


settings = Settings()
