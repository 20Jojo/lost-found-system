from sqlalchemy import Column, Integer, String, Float, DateTime, Enum, ForeignKey, Text, JSON, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import enum

from app.db.session import Base


class DeviceCategory(str, enum.Enum):
    mobile_phone = "mobile_phone"
    laptop = "laptop"
    tablet = "tablet"
    smartwatch = "smartwatch"
    headphones = "headphones"
    charger = "charger"
    external_storage = "external_storage"
    other = "other"


class ReportStatus(str, enum.Enum):
    active = "active"
    matched = "matched"
    resolved = "resolved"
    closed = "closed"


class LostReport(Base):
    __tablename__ = "lost_reports"

    id = Column(Integer, primary_key=True, index=True)
    reporter_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    # Device info
    category = Column(Enum(DeviceCategory), nullable=False)
    brand = Column(String(100), nullable=True)
    model = Column(String(100), nullable=True)
    color = Column(String(50), nullable=True)
    description = Column(Text, nullable=False)
    serial_number = Column(String(100), nullable=True)
    distinctive_features = Column(Text, nullable=True)

    # PRIVATE — used for ownership verification challenge, never shown publicly
    hidden_identifier = Column(Text, nullable=True)

    # Context
    last_seen_location = Column(String(300), nullable=False)
    last_seen_datetime = Column(DateTime(timezone=True), nullable=False)

    # Status
    status = Column(Enum(ReportStatus), default=ReportStatus.active)

    # Embedding for ML matching
    embedding = Column(JSON, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    reporter = relationship("User", back_populates="lost_reports", foreign_keys=[reporter_id])
    matches = relationship("Match", back_populates="lost_report", foreign_keys="Match.lost_report_id")
    claims = relationship("OwnershipClaim", back_populates="lost_report")


class FoundReport(Base):
    __tablename__ = "found_reports"

    id = Column(Integer, primary_key=True, index=True)
    reporter_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    # Device info
    category = Column(Enum(DeviceCategory), nullable=False)
    brand = Column(String(100), nullable=True)
    model = Column(String(100), nullable=True)
    color = Column(String(50), nullable=True)
    description = Column(Text, nullable=False)

    # Context
    found_location = Column(String(300), nullable=False)
    found_datetime = Column(DateTime(timezone=True), nullable=False)
    photo_urls = Column(JSON, nullable=True)

    # Status
    status = Column(Enum(ReportStatus), default=ReportStatus.active)

    # Custody
    custody_location = Column(String(300), nullable=True)
    custody_officer_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    custody_taken_at = Column(DateTime(timezone=True), nullable=True)

    # Embedding for ML matching
    embedding = Column(JSON, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    reporter = relationship("User", back_populates="found_reports", foreign_keys=[reporter_id])
    custody_officer = relationship("User", foreign_keys=[custody_officer_id])
    matches = relationship("Match", back_populates="found_report", foreign_keys="Match.found_report_id")


class MatchStatus(str, enum.Enum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"
    returned = "returned"


class Match(Base):
    __tablename__ = "matches"

    id = Column(Integer, primary_key=True, index=True)
    lost_report_id = Column(Integer, ForeignKey("lost_reports.id"), nullable=False)
    found_report_id = Column(Integer, ForeignKey("found_reports.id"), nullable=False)

    # ML score
    score = Column(Float, nullable=False)
    score_breakdown = Column(JSON, nullable=True)

    # Verification
    status = Column(Enum(MatchStatus), default=MatchStatus.pending)
    reviewed_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    reviewed_at = Column(DateTime(timezone=True), nullable=True)
    review_notes = Column(Text, nullable=True)

    # Return
    returned_at = Column(DateTime(timezone=True), nullable=True)
    return_confirmed_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    lost_report = relationship("LostReport", back_populates="matches", foreign_keys=[lost_report_id])
    found_report = relationship("FoundReport", back_populates="matches", foreign_keys=[found_report_id])
    reviewed_by = relationship("User", foreign_keys=[reviewed_by_id])
    return_confirmed_by = relationship("User", foreign_keys=[return_confirmed_by_id])


class ClaimStatus(str, enum.Enum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"


class OwnershipClaim(Base):
    """
    A user submits a claim on a lost report tied to a found device match.
    They must answer the hidden identifier challenge to prove ownership.
    """
    __tablename__ = "ownership_claims"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, ForeignKey("matches.id"), nullable=False)
    lost_report_id = Column(Integer, ForeignKey("lost_reports.id"), nullable=False)
    claimant_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    # Their answer to the hidden identifier challenge
    challenge_answer = Column(Text, nullable=True)
    challenge_passed = Column(Boolean, nullable=True)  # None = not checked yet

    # Additional proof they provide
    proof_description = Column(Text, nullable=True)

    # Officer decision
    status = Column(Enum(ClaimStatus), default=ClaimStatus.pending)
    reviewed_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    reviewed_at = Column(DateTime(timezone=True), nullable=True)
    review_notes = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    lost_report = relationship("LostReport", back_populates="claims")
    claimant = relationship("User", foreign_keys=[claimant_id])
    reviewed_by = relationship("User", foreign_keys=[reviewed_by_id])


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    action = Column(String(100), nullable=False)
    entity_type = Column(String(50), nullable=True)
    entity_id = Column(Integer, nullable=True)
    details = Column(JSON, nullable=True)
    ip_address = Column(String(45), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="audit_logs")
