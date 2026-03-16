from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime
from app.models.report import DeviceCategory, ReportStatus, MatchStatus
from app.schemas.user import UserOut


# ---------- Lost Reports ----------

class LostReportCreate(BaseModel):
    category: DeviceCategory
    brand: Optional[str] = None
    model: Optional[str] = None
    color: Optional[str] = None
    description: str
    serial_number: Optional[str] = None
    distinctive_features: Optional[str] = None
    last_seen_location: str
    last_seen_datetime: datetime


class LostReportUpdate(BaseModel):
    description: Optional[str] = None
    distinctive_features: Optional[str] = None
    status: Optional[ReportStatus] = None


class LostReportOut(BaseModel):
    id: int
    category: DeviceCategory
    brand: Optional[str]
    model: Optional[str]
    color: Optional[str]
    description: str
    serial_number: Optional[str]
    distinctive_features: Optional[str]
    last_seen_location: str
    last_seen_datetime: datetime
    status: ReportStatus
    reporter: UserOut
    created_at: datetime
    updated_at: Optional[datetime]

    class Config:
        from_attributes = True


# ---------- Found Reports ----------

class FoundReportCreate(BaseModel):
    category: DeviceCategory
    brand: Optional[str] = None
    model: Optional[str] = None
    color: Optional[str] = None
    description: str
    found_location: str
    found_datetime: datetime
    photo_urls: Optional[List[str]] = None


class FoundReportUpdate(BaseModel):
    description: Optional[str] = None
    custody_location: Optional[str] = None
    status: Optional[ReportStatus] = None


class FoundReportOut(BaseModel):
    id: int
    category: DeviceCategory
    brand: Optional[str]
    model: Optional[str]
    color: Optional[str]
    description: str
    found_location: str
    found_datetime: datetime
    photo_urls: Optional[List[str]]
    status: ReportStatus
    custody_location: Optional[str]
    custody_officer: Optional[UserOut]
    custody_taken_at: Optional[datetime]
    reporter: UserOut
    created_at: datetime

    class Config:
        from_attributes = True


# ---------- Matches ----------

class MatchOut(BaseModel):
    id: int
    lost_report_id: int
    found_report_id: int
    score: float
    score_breakdown: Optional[Dict[str, Any]]
    status: MatchStatus
    reviewed_by: Optional[UserOut]
    reviewed_at: Optional[datetime]
    review_notes: Optional[str]
    returned_at: Optional[datetime]
    created_at: datetime
    lost_report: Optional[LostReportOut]
    found_report: Optional[FoundReportOut]

    class Config:
        from_attributes = True


class MatchReview(BaseModel):
    status: MatchStatus  # approved or rejected
    review_notes: Optional[str] = None


class MatchRunRequest(BaseModel):
    lost_report_id: Optional[int] = None  # if None, run for all active


# ---------- Stats ----------

class DashboardStats(BaseModel):
    total_lost: int
    total_found: int
    total_matches: int
    pending_matches: int
    resolved_today: int
    recovery_rate: float
