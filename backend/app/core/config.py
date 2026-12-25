from functools import lru_cache
from typing import Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", extra="ignore", hide_input_in_errors=True, env_ignore_empty=True
    )

    mail_dir: str = "/tmp/insightflow-mail"
    web_origins: str = "http://localhost:3310,http://127.0.0.1:3310,http://localhost:3000,http://127.0.0.1:3000"
    openai_api_key: SecretStr | None = None
    openai_model: str = ""
    input_price: float | None = Field(default=None, ge=0)
    output_price: float | None = Field(default=None, ge=0)
    mfa_key: SecretStr | None = None
    app_env: Literal["development", "test", "staging", "production"] = "development"
    app_timezone: str = "Asia/Phnom_Penh"
    postgres_host: str = "postgres"
    postgres_port: int = Field(default=5432, ge=1, le=65535)
    postgres_db: str = "insightflow"
    postgres_user: str = "insightflow"
    postgres_password: SecretStr = Field(min_length=20)
    redis_host: str = "redis"
    redis_port: int = Field(default=6379, ge=1, le=65535)

    @field_validator("app_timezone")
    @classmethod
    def valid_timezone(cls, name: str) -> str:
        try:
            ZoneInfo(name)
        except ZoneInfoNotFoundError as exc:
            raise ValueError("Invalid IANA time zone") from exc
        return name

    @property
    def database_url(self) -> URL:
        return URL.create(
            "postgresql+psycopg",
            username=self.postgres_user,
            password=self.postgres_password.get_secret_value(),
            host=self.postgres_host,
            port=self.postgres_port,
            database=self.postgres_db,
        )

    @property
    def redis_url(self) -> str:
        return f"redis://{self.redis_host}:{self.redis_port}/0"


@lru_cache
def get_settings() -> Settings:
    return Settings()
