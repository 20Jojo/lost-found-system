from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session
from typing import List, Optional

from app.db.session import get_db
from app.models.user import User
from app.models.report import LostReport, FoundReport, ReportStatus
from app.schemas.report import LostReportCreate, LostReportOut, LostReportUpdate
from app.core.security import get_current_user
from app.core.permissions import require_permission
from app.services.matching import build_device_text, get_embedding, run_matching_for_report
from app.services.audit import log_action, Actions
from app.core.rate_limit import limit_report

router = APIRouter(prefix="/lost-reports", tags=["Lost Reports"])


@router.post("/", response_model=LostReportOut, status_code=201)
def create_lost_report(
    report_data: LostReportCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    limit_report(request, current_user.id)
    text = build_device_text(
        report_data.category.value, report_data.brand, report_data.model,
        report_data.color, report_data.description, report_data.distinctive_features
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

    # Run top-K matching against all active found reports
    found_reports = db.query(FoundReport).filter(
        FoundReport.status == ReportStatus.active
    ).all()
    run_matching_for_report(report, found_reports, db)

    log_action(db, Actions.LOST_REPORT_CREATED, user_id=current_user.id,
               entity_type="lost_report", entity_id=report.id,
               details={"category": report_data.category.value})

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
