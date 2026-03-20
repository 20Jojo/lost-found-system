from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime

from app.db.session import get_db
from app.models.user import User
from app.models.report import Match, MatchStatus, LostReport, FoundReport, ReportStatus
from app.models.outcome import MatchOutcome
from app.schemas.report import MatchOut, MatchReview
from app.core.security import get_current_user
from app.core.permissions import require_permission
from app.services.audit import log_action, Actions
from app.services.email import send_match_notification_email

router = APIRouter(prefix="/matches", tags=["Matches"])


def _log_outcome(db: Session, match: Match, label: int, officer_id: int):
    """
    Store the feature vector + officer decision as training data.
    Then trigger retraining if enough samples exist.
    """
    breakdown = match.score_breakdown or {}

    # Avoid duplicate outcomes
    existing = db.query(MatchOutcome).filter(MatchOutcome.match_id == match.id).first()
    if existing:
        return

    outcome = MatchOutcome(
        match_id=match.id,
        text_similarity=breakdown.get("text_similarity", 0.0),
        category_match=breakdown.get("category_match", breakdown.get("category", 0.0)),
        time_proximity=breakdown.get("time_proximity", 0.0),
        location_match=breakdown.get("location_match", breakdown.get("location", 0.0)),
        brand_model_match=breakdown.get("brand_model_match", breakdown.get("brand_model", 0.0)),
        color_match=breakdown.get("color_match", breakdown.get("color", 0.0)),
        label=label,
        original_score=match.score,
        decided_by_id=officer_id,
    )
    db.add(outcome)
    db.commit()

    # Try to retrain
    from app.services.reranker import train_from_outcomes
    result = train_from_outcomes(db)
    if result["status"] == "trained":
        import logging
        logging.getLogger(__name__).info(
            f"Reranker retrained: {result['samples']} samples, "
            f"accuracy={result.get('accuracy')}"
        )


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
    if current_user.role == "student":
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
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("review_match"))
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
        lost = db.query(LostReport).filter(LostReport.id == match.lost_report_id).first()
        found = db.query(FoundReport).filter(FoundReport.id == match.found_report_id).first()
        if lost:
            lost.status = ReportStatus.matched
            if lost.reporter and lost.reporter.is_verified:
                try:
                    send_match_notification_email(
                        lost.reporter.email, lost.reporter.full_name,
                        match.id, match.score
                    )
                except Exception:
                    pass
        if found:
            found.status = ReportStatus.matched

    db.commit()
    db.refresh(match)

    # Log outcome for training: approved/returned = 1, rejected = 0
    label = 1 if review.status == MatchStatus.approved else 0
    _log_outcome(db, match, label, current_user.id)

    action = Actions.MATCH_APPROVED if review.status == MatchStatus.approved else Actions.MATCH_REJECTED
    log_action(db, action, user_id=current_user.id,
               entity_type="match", entity_id=match.id,
               details={"status": review.status.value, "notes": review.review_notes},
               ip_address=request.client.host)

    return match


@router.post("/{match_id}/confirm-return", response_model=MatchOut)
def confirm_return(
    match_id: int,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("confirm_return"))
):
    match = db.query(Match).filter(Match.id == match_id).first()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    if match.status != MatchStatus.approved:
        raise HTTPException(status_code=400, detail="Match must be approved before return")

    match.status = MatchStatus.returned
    match.returned_at = datetime.utcnow()
    match.return_confirmed_by_id = current_user.id

    lost = db.query(LostReport).filter(LostReport.id == match.lost_report_id).first()
    found = db.query(FoundReport).filter(FoundReport.id == match.found_report_id).first()
    if lost:
        lost.status = ReportStatus.resolved
    if found:
        found.status = ReportStatus.resolved

    db.commit()
    db.refresh(match)

    # Confirm return also counts as positive label
    _log_outcome(db, match, 1, current_user.id)

    log_action(db, Actions.MATCH_RETURNED, user_id=current_user.id,
               entity_type="match", entity_id=match.id,
               ip_address=request.client.host)

    return match
