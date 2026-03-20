"""
MatchOutcome — stores feature vectors and labels from officer decisions.
This is the training data for the adaptive reranker.
"""
from sqlalchemy import Column, Integer, Float, DateTime, Boolean, ForeignKey, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.db.session import Base


class MatchOutcome(Base):
    __tablename__ = "match_outcomes"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, ForeignKey("matches.id"), nullable=False, unique=True)

    # Feature vector — same 6 signals used in scoring
    text_similarity = Column(Float, nullable=False)
    category_match = Column(Float, nullable=False)
    time_proximity = Column(Float, nullable=False)
    location_match = Column(Float, nullable=False)
    brand_model_match = Column(Float, nullable=False)
    color_match = Column(Float, nullable=False)

    # Label: 1 = confirmed match (approved/returned), 0 = rejected
    label = Column(Integer, nullable=False)

    # Original rule-based score for comparison
    original_score = Column(Float, nullable=False)

    # Who decided
    decided_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    match = relationship("Match", foreign_keys=[match_id])
    decided_by = relationship("User", foreign_keys=[decided_by_id])
