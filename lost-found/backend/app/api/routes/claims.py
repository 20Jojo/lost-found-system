from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime
from pydantic import BaseModel
from typing import Optional

from app.db.session import get_db
from app.models.user import User
from app.models.report import OwnershipClaim, Match, LostReport, ClaimStatus, MatchStatus
from app.core.security import get_current_user
from app.core.permissions import require_permission
from app.core.rate_limit import limit_claim
from app.services.audit import log_action, Actions

router = APIRouter(prefix="/claims", tags=["Ownership Claims"])


class ClaimCreate(BaseModel):
    match_id: int
    challenge_answer: Optional[str] = None  # Answer to hidden identifier
    proof_description: Optional[str] = None  # Any additional proof they describe


class ClaimReview(BaseModel):
    status: ClaimStatus  # approved or rejected
    review_notes: Optional[str] = None


class ClaimOut(BaseModel):
    id: int
    match_id: int
    lost_report_id: int
    challenge_answer: Optional[str]
    challenge_passed: Optional[bool]
    proof_description: Optional[str]
    status: ClaimStatus
    review_notes: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


@router.post("/", response_model=ClaimOut, status_code=201)
def submit_claim(
    claim_data: ClaimCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("submit_claim"))
):
    limit_claim(request, current_user.id)
    match = db.query(Match).filter(Match.id == claim_data.match_id).first()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")

    lost = db.query(LostReport).filter(LostReport.id == match.lost_report_id).first()

    # Only the original reporter can submit a claim
    if lost.reporter_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the original reporter can claim this item")

    # Check not already claimed
    existing = db.query(OwnershipClaim).filter(
        OwnershipClaim.match_id == claim_data.match_id,
        OwnershipClaim.claimant_id == current_user.id,
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="You have already submitted a claim for this match")

    # Check the hidden identifier answer
    challenge_passed = None
    if lost.hidden_identifier and claim_data.challenge_answer:
        # Case-insensitive comparison, strip whitespace
        challenge_passed = (
            claim_data.challenge_answer.strip().lower() ==
            lost.hidden_identifier.strip().lower()
        )

    claim = OwnershipClaim(
        match_id=claim_data.match_id,
        lost_report_id=match.lost_report_id,
        claimant_id=current_user.id,
        challenge_answer=claim_data.challenge_answer,
        challenge_passed=challenge_passed,
        proof_description=claim_data.proof_description,
    )
    db.add(claim)
    db.commit()
    db.refresh(claim)

    log_action(db, Actions.CLAIM_SUBMITTED, user_id=current_user.id,
               entity_type="claim", entity_id=claim.id,
               details={"match_id": claim_data.match_id, "challenge_passed": challenge_passed},
               ip_address=request.client.host)

    return claim


@router.get("/", response_model=List[ClaimOut])
def list_claims(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(OwnershipClaim)
    if current_user.role == "student":
        query = query.filter(OwnershipClaim.claimant_id == current_user.id)
    return query.order_by(OwnershipClaim.created_at.desc()).all()


@router.get("/{claim_id}", response_model=ClaimOut)
def get_claim(claim_id: int, db: Session = Depends(get_db),
              current_user: User = Depends(get_current_user)):
    claim = db.query(OwnershipClaim).filter(OwnershipClaim.id == claim_id).first()
    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found")
    return claim


@router.post("/{claim_id}/review", response_model=ClaimOut)
def review_claim(
    claim_id: int,
    review: ClaimReview,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("review_match"))
):
    claim = db.query(OwnershipClaim).filter(OwnershipClaim.id == claim_id).first()
    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found")
    if claim.status != ClaimStatus.pending:
        raise HTTPException(status_code=400, detail="Claim already reviewed")

    claim.status = review.status
    claim.reviewed_by_id = current_user.id
    claim.reviewed_at = datetime.utcnow()
    claim.review_notes = review.review_notes
    db.commit()
    db.refresh(claim)

    action = Actions.CLAIM_APPROVED if review.status == ClaimStatus.approved else Actions.CLAIM_REJECTED
    log_action(db, action, user_id=current_user.id,
               entity_type="claim", entity_id=claim.id,
               details={"review_notes": review.review_notes},
               ip_address=request.client.host)

    return claim
