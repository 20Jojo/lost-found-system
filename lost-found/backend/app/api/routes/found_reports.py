from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
import os, uuid, aiofiles

from app.db.session import get_db
from app.models.user import User
from app.models.report import FoundReport, LostReport, Match, ReportStatus
from app.schemas.report import FoundReportCreate, FoundReportOut, FoundReportUpdate
from app.core.security import get_current_user, require_role
from app.core.config import settings
from app.services.matching import build_device_text, get_embedding, compute_match_score

router = APIRouter(prefix="/found-reports", tags=["Found Reports"])


@router.post("/", response_model=FoundReportOut, status_code=201)
def create_found_report(
    report_data: FoundReportCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    text = build_device_text(
        report_data.category.value,
        report_data.brand,
        report_data.model,
        report_data.color,
        report_data.description,
    )
    embedding = get_embedding(text)

    report = FoundReport(
        reporter_id=current_user.id,
        **report_data.model_dump(),
        embedding=embedding
    )
    db.add(report)
    db.commit()
    db.refresh(report)

    # Run matching against active lost reports
    _run_matching_for_found(report.id, db)

    return report


@router.get("/", response_model=List[FoundReportOut])
def list_found_reports(
    category: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    my_reports: bool = Query(False),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(FoundReport)
    if my_reports:
        query = query.filter(FoundReport.reporter_id == current_user.id)
    if category:
        query = query.filter(FoundReport.category == category)
    if status:
        query = query.filter(FoundReport.status == status)
    return query.order_by(FoundReport.created_at.desc()).offset(skip).limit(limit).all()


@router.get("/{report_id}", response_model=FoundReportOut)
def get_found_report(report_id: int, db: Session = Depends(get_db),
                     current_user: User = Depends(get_current_user)):
    report = db.query(FoundReport).filter(FoundReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return report


@router.patch("/{report_id}", response_model=FoundReportOut)
def update_found_report(
    report_id: int,
    update_data: FoundReportUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    report = db.query(FoundReport).filter(FoundReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if report.reporter_id != current_user.id and current_user.role not in ["security_officer", "admin"]:
        raise HTTPException(status_code=403, detail="Not authorized")

    for field, value in update_data.model_dump(exclude_unset=True).items():
        setattr(report, field, value)
    db.commit()
    db.refresh(report)
    return report


@router.post("/{report_id}/take-custody", response_model=FoundReportOut)
def take_custody(
    report_id: int,
    custody_location: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("security_officer", "admin"))
):
    report = db.query(FoundReport).filter(FoundReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    report.custody_officer_id = current_user.id
    report.custody_location = custody_location
    report.custody_taken_at = datetime.utcnow()
    db.commit()
    db.refresh(report)
    return report


def _run_matching_for_found(found_report_id: int, db: Session):
    """Run matching engine for a newly created found report."""
    found = db.query(FoundReport).filter(FoundReport.id == found_report_id).first()
    if not found or not found.embedding:
        return

    lost_reports = db.query(LostReport).filter(
        LostReport.status == ReportStatus.active
    ).all()

    for lost in lost_reports:
        if not lost.embedding:
            continue

        existing = db.query(Match).filter(
            Match.lost_report_id == lost.id,
            Match.found_report_id == found.id
        ).first()
        if existing:
            continue

        score, breakdown = compute_match_score(
            lost_embedding=lost.embedding,
            found_embedding=found.embedding,
            lost_category=lost.category.value,
            found_category=found.category.value,
            lost_brand=lost.brand,
            found_brand=found.brand,
            lost_model=lost.model,
            found_model=found.model,
            lost_color=lost.color,
            found_color=found.color,
            lost_location=lost.last_seen_location,
            found_location=found.found_location,
            lost_datetime=lost.last_seen_datetime,
            found_datetime=found.found_datetime,
        )

        if score >= 0.5:
            match = Match(
                lost_report_id=lost.id,
                found_report_id=found.id,
                score=score,
                score_breakdown=breakdown,
            )
            db.add(match)

    db.commit()
