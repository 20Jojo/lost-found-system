from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os
import time

from app.core.config import settings
from app.db.session import engine, Base
from app.api.routes import auth, lost_reports, found_reports, matches, admin

# Import models so they're registered with Base
from app.models import user, report  # noqa

# Create upload directory
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

# Wait for DB to be ready before creating tables
def wait_for_db():
    for i in range(10):
        try:
            with engine.connect():
                print("Database is ready!")
                break
        except Exception as e:
            print(f"DB not ready, retrying in 3s... ({i+1}/10): {e}")
            time.sleep(3)
    else:
        print("Could not connect to database after 10 attempts")

wait_for_db()
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Intelligent Lost & Found System",
    description="AI-powered lost and found platform for institutions",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL, "http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Static files for uploads
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

# Routers
app.include_router(auth.router, prefix="/api")
app.include_router(lost_reports.router, prefix="/api")
app.include_router(found_reports.router, prefix="/api")
app.include_router(matches.router, prefix="/api")
app.include_router(admin.router, prefix="/api")


@app.get("/")
def root():
    return {"message": "Intelligent Lost & Found API", "docs": "/api/docs"}


@app.get("/health")
def health():
    return {"status": "ok"}