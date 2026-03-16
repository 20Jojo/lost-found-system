from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime

from app.db.session import get_db
from app.models.user import User
from app.models.report import Match, MatchStatus, LostReport, FoundReport, ReportStatus
from app.schemas.report import MatchOut, MatchReview
from app.core.security import get_current_user, require_role

router = APIRouter(prefix="/matches", tags=["Matches"])


@router.get("/", response_model=List[MatchOut])
def list_matches(
    status: Optional[str] = Query(None),
    min_score: float = Query(0.0, ge=0, le=1),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Match)

    # Students only see matches involving their reports
    if current_user.role == "student":
        from sqlalchemy import or_
        query = query.join(LostReport, Match.lost_report_id == LostReport.id)\
                     .filter(LostReport.reporter_id == current_user.id)

    if status:
        query = query.filter(Match.status == status)
    if min_score > 0:
        query = query.filter(Match.score >= min_score)

    return query.order_by(Match.score.desc()).offset(skip).limit(limit).all()


@router.get("/{match_id}", response_model=MatchOut)
def get_match(match_id: int, db: Session = Depends(get_db),
              current_user: User = Depends(get_current_user)):
    match = db.query(Match).filter(Match.id == match_id).first()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    return match


@router.post("/{match_id}/review", response_model=MatchOut)
def review_match(
    match_id: int,
    review: MatchReview,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("security_officer", "admin"))
):
    match = db.query(Match).filter(Match.id == match_id).first()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    if match.status != MatchStatus.pending:
        raise HTTPException(status_code=400, detail="Match already reviewed")

    match.status = review.status
    match.reviewed_by_id = current_user.id
    match.reviewed_at = datetime.utcnow()
    match.review_notes = review.review_notes

    if review.status == MatchStatus.approved:
        # Mark reports as matched
        lost = db.query(LostReport).filter(LostReport.id == match.lost_report_id).first()
        found = db.query(FoundReport).filter(FoundReport.id == match.found_report_id).first()
        if lost:
            lost.status = ReportStatus.matched
        if found:
            found.status = ReportStatus.matched

    db.commit()
    db.refresh(match)
    return match


@router.post("/{match_id}/confirm-return", response_model=MatchOut)
def confirm_return(
    match_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("security_officer", "admin"))
):
    match = db.query(Match).filter(Match.id == match_id).first()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    if match.status != MatchStatus.approved:
        raise HTTPException(status_code=400, detail="Match must be approved before return")

    match.status = MatchStatus.returned
    match.returned_at = datetime.utcnow()
    match.return_confirmed_by_id = current_user.id

    # Mark both reports as resolved
    lost = db.query(LostReport).filter(LostReport.id == match.lost_report_id).first()
    found = db.query(FoundReport).filter(FoundReport.id == match.found_report_id).first()
    if lost:
        lost.status = ReportStatus.resolved
    if found:
        found.status = ReportStatus.resolved

    db.commit()
    db.refresh(match)
    return match
