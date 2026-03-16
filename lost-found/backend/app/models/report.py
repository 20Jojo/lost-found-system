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
    
    # Context
    last_seen_location = Column(String(300), nullable=False)
    last_seen_datetime = Column(DateTime(timezone=True), nullable=False)
    
    # Status
    status = Column(Enum(ReportStatus), default=ReportStatus.active)
    
    # Embedding for ML matching (stored as JSON array)
    embedding = Column(JSON, nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    reporter = relationship("User", back_populates="lost_reports", foreign_keys=[reporter_id])
    matches = relationship("Match", back_populates="lost_report", foreign_keys="Match.lost_report_id")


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
    photo_urls = Column(JSON, nullable=True)  # list of URLs
    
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
    score_breakdown = Column(JSON, nullable=True)  # {"text": 0.8, "location": 0.9, ...}
    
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
