"""Application settings loaded from environment variables (see .env.example)."""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./eventra.db"
    jwt_secret: str = "dev-only-secret-change-me-dev-only-secret"
    jwt_expire_minutes: int = 60
    # Local-dev convenience only. In production set false and run `alembic upgrade head`.
    auto_create_tables: bool = True
    cors_origins: str = "http://localhost:5173"
    # Comma-separated emails that receive the admin role on registration.
    admin_emails: str = ""

    @property
    def admin_email_set(self) -> set[str]:
        return {e.strip().lower() for e in self.admin_emails.split(",") if e.strip()}

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]
