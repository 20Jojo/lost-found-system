from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime

from app.db.session import get_db
from app.models.user import User
from app.models.report import FoundReport, LostReport, ReportStatus
from app.schemas.report import FoundReportCreate, FoundReportOut, FoundReportUpdate
from app.core.security import get_current_user
from app.core.permissions import require_permission
from app.core.rate_limit import limit_report
from app.services.matching import build_device_text, get_embedding, run_matching_for_report
from app.services.audit import log_action, Actions

router = APIRouter(prefix="/found-reports", tags=["Found Reports"])


@router.post("/", response_model=FoundReportOut, status_code=201)
def create_found_report(
    report_data: FoundReportCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    limit_report(request, current_user.id)
    text = build_device_text(
        report_data.category.value, report_data.brand, report_data.model,
        report_data.color, report_data.description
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

    # Run top-K matching against all active lost reports
    # We create a dummy lost-side scan by iterating lost reports
    lost_reports = db.query(LostReport).filter(
        LostReport.status == ReportStatus.active
    ).all()

    from app.models.report import Match
    from app.services.matching import compute_match_score, get_top_k_candidates, TOP_K
    import numpy as np

    candidates = [(l.id, l.embedding) for l in lost_reports if l.embedding]
    if candidates and report.embedding:
        top_k = get_top_k_candidates(report.embedding, candidates, k=TOP_K)
        lost_map = {l.id: l for l in lost_reports if l.embedding}

        for lost_id, _ in top_k:
            lost = lost_map.get(lost_id)
            if not lost:
                continue
            existing = db.query(Match).filter(
                Match.lost_report_id == lost.id,
                Match.found_report_id == report.id
            ).first()
            if existing:
                continue
            score, breakdown = compute_match_score(
                lost.embedding, report.embedding,
                lost.category.value, report.category.value,
                lost.brand, report.brand,
                lost.model, report.model,
                lost.color, report.color,
                lost.last_seen_location, report.found_location,
                lost.last_seen_datetime, report.found_datetime,
            )
            if score >= 0.5:
                db.add(Match(
                    lost_report_id=lost.id,
                    found_report_id=report.id,
                    score=score,
                    score_breakdown=breakdown,
                ))
        db.commit()

    log_action(db, Actions.FOUND_REPORT_CREATED, user_id=current_user.id,
               entity_type="found_report", entity_id=report.id)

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
    current_user: User = Depends(require_permission("take_custody"))
):
    report = db.query(FoundReport).filter(FoundReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    report.custody_officer_id = current_user.id
    report.custody_location = custody_location
    report.custody_taken_at = datetime.utcnow()
    db.commit()
    db.refresh(report)

    log_action(db, Actions.CUSTODY_TAKEN, user_id=current_user.id,
               entity_type="found_report", entity_id=report_id,
               details={"location": custody_location})

    return report
