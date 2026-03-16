from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql://postgres:password@localhost:5432/lost_found_db"
    SECRET_KEY: str = "change-this-secret-key-in-production-32chars!!"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    UPLOAD_DIR: str = "uploads"
    MAX_FILE_SIZE: int = 5242880  # 5MB

    FRONTEND_URL: str = "http://localhost:5173"

    EMBEDDING_MODEL: str = "all-MiniLM-L6-v2"
    MATCH_THRESHOLD: float = 0.65

    class Config:
        env_file = ".env"


settings = Settings()
