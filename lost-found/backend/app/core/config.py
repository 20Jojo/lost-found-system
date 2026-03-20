from pydantic_settings import BaseSettings
from typing import List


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

    # Email (MailHog for dev)
    SMTP_HOST: str = "mailhog"
    SMTP_PORT: int = 1025
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    EMAIL_FROM: str = "noreply@findit.university.ac.ke"
    EMAIL_FROM_NAME: str = "FindIt System"

    # Domain whitelist — comma-separated
    ALLOWED_EMAIL_DOMAINS: str = "university.ac.ke,student.ac.ke,staff.ac.ke"

    # Invite token expiry (hours)
    INVITE_TOKEN_EXPIRE_HOURS: int = 48

    # Email verification token expiry (hours)
    EMAIL_VERIFY_TOKEN_EXPIRE_HOURS: int = 24

    @property
    def allowed_domains(self) -> List[str]:
        return [d.strip() for d in self.ALLOWED_EMAIL_DOMAINS.split(",")]

    class Config:
        env_file = ".env"


settings = Settings()
