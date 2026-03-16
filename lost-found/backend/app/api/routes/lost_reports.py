from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime

from app.db.session import get_db
from app.models.user import User
from app.models.report import LostReport, ReportStatus
from app.schemas.report import LostReportCreate, LostReportOut, LostReportUpdate
from app.core.security import get_current_user, require_role
from app.services.matching import build_device_text, get_embedding

router = APIRouter(prefix="/lost-reports", tags=["Lost Reports"])


@router.post("/", response_model=LostReportOut, status_code=201)
def create_lost_report(
    report_data: LostReportCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Build embedding from device description
    text = build_device_text(
        report_data.category.value,
        report_data.brand,
        report_data.model,
        report_data.color,
        report_data.description,
        report_data.distinctive_features
    )
    embedding = get_embedding(text)

    report = LostReport(
        reporter_id=current_user.id,
        **report_data.model_dump(),
        embedding=embedding
    )
    db.add(report)
    db.commit()
    db.refresh(report)

    # Trigger async matching in background (simplified: run inline for demo)
    _run_matching_for_report(report.id, db)

    return report


@router.get("/", response_model=List[LostReportOut])
def list_lost_reports(
    category: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    my_reports: bool = Query(False),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(LostReport)

    if my_reports:
        query = query.filter(LostReport.reporter_id == current_user.id)
    if category:
        query = query.filter(LostReport.category == category)
    if status:
        query = query.filter(LostReport.status == status)

    return query.order_by(LostReport.created_at.desc()).offset(skip).limit(limit).all()


@router.get("/{report_id}", response_model=LostReportOut)
def get_lost_report(report_id: int, db: Session = Depends(get_db),
                    current_user: User = Depends(get_current_user)):
    report = db.query(LostReport).filter(LostReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return report


@router.patch("/{report_id}", response_model=LostReportOut)
def update_lost_report(
    report_id: int,
    update_data: LostReportUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    report = db.query(LostReport).filter(LostReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if report.reporter_id != current_user.id and current_user.role not in ["security_officer", "admin"]:
        raise HTTPException(status_code=403, detail="Not authorized")

    for field, value in update_data.model_dump(exclude_unset=True).items():
        setattr(report, field, value)

    db.commit()
    db.refresh(report)
    return report


@router.delete("/{report_id}", status_code=204)
def delete_lost_report(
    report_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    report = db.query(LostReport).filter(LostReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if report.reporter_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized")
    db.delete(report)
    db.commit()


def _run_matching_for_report(lost_report_id: int, db: Session):
    """Run matching engine for a newly created lost report."""
    from app.models.report import FoundReport, Match
    from app.services.matching import compute_match_score

    lost = db.query(LostReport).filter(LostReport.id == lost_report_id).first()
    if not lost or not lost.embedding:
        return

    found_reports = db.query(FoundReport).filter(
        FoundReport.status == ReportStatus.active
    ).all()

    for found in found_reports:
        if not found.embedding:
            continue

        # Check if match already exists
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

        if score >= 0.5:  # Store any match above 0.5
            match = Match(
                lost_report_id=lost.id,
                found_report_id=found.id,
                score=score,
                score_breakdown=breakdown,
            )
            db.add(match)

    db.commit()
