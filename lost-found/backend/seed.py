"""
Seed script — creates demo users and sample reports.
Run: docker-compose exec backend python seed.py
"""
import sys
sys.path.append(".")

from app.db.session import SessionLocal
from app.models.user import User, UserRole
from app.models.report import LostReport, FoundReport, DeviceCategory
from app.core.security import get_password_hash
from app.services.matching import build_device_text, get_embedding
from datetime import datetime, timedelta

db = SessionLocal()
print("Seeding demo data...")

users_data = [
    {"full_name": "Admin User", "email": "admin@university.ac.ke", "password": "admin123", "role": UserRole.admin},
    {"full_name": "Officer James Mwangi", "email": "officer@staff.ac.ke", "password": "officer123", "role": UserRole.security_officer},
    {"full_name": "Alice Wanjiru", "email": "alice@student.ac.ke", "password": "student123", "role": UserRole.student, "student_id": "S001"},
    {"full_name": "Brian Ochieng", "email": "brian@student.ac.ke", "password": "student123", "role": UserRole.student, "student_id": "S002"},
    {"full_name": "Carol Njeri", "email": "carol@student.ac.ke", "password": "student123", "role": UserRole.student, "student_id": "S003"},
]

created_users = {}
for u in users_data:
    existing = db.query(User).filter(User.email == u["email"]).first()
    if not existing:
        user = User(
            full_name=u["full_name"],
            email=u["email"],
            hashed_password=get_password_hash(u["password"]),
            role=u["role"],
            student_id=u.get("student_id"),
            is_verified=True,  # Pre-verified for demo
            is_active=True,
        )
        db.add(user)
        db.flush()
        created_users[u["email"]] = user
        print(f"  Created user: {u['email']}")
    else:
        # Ensure existing demo users are verified
        existing.is_verified = True
        created_users[u["email"]] = existing
        print(f"  User exists: {u['email']}")

db.commit()

alice = created_users["alice@student.ac.ke"]
brian = created_users["brian@student.ac.ke"]
carol = created_users["carol@student.ac.ke"]
officer = created_users["officer@staff.ac.ke"]

lost_data = [
    {
        "reporter_id": alice.id,
        "category": DeviceCategory.mobile_phone,
        "brand": "Samsung", "model": "Galaxy S23", "color": "Black",
        "description": "Black Samsung Galaxy S23 with cracked screen protector and red phone case",
        "distinctive_features": "Sticker of a cat on the back cover",
        "hidden_identifier": "cat sticker",  # Used for ownership challenge
        "last_seen_location": "Main Library, 2nd Floor Study Area",
        "last_seen_datetime": datetime.utcnow() - timedelta(hours=5),
    },
    {
        "reporter_id": brian.id,
        "category": DeviceCategory.laptop,
        "brand": "HP", "model": "EliteBook 840", "color": "Silver",
        "description": "Silver HP EliteBook 840 laptop, engineering faculty sticker on lid",
        "distinctive_features": "Scratch on bottom right corner",
        "hidden_identifier": "scratch bottom right",
        "last_seen_location": "Engineering Computer Lab, Block C",
        "last_seen_datetime": datetime.utcnow() - timedelta(hours=10),
    },
    {
        "reporter_id": carol.id,
        "category": DeviceCategory.headphones,
        "brand": "Sony", "model": "WH-1000XM5", "color": "White",
        "description": "White Sony noise-cancelling headphones in original black case",
        "hidden_identifier": "right ear cup has small dent",
        "last_seen_location": "Student Cafeteria near Block A",
        "last_seen_datetime": datetime.utcnow() - timedelta(hours=2),
    },
]

for d in lost_data:
    text = build_device_text(d["category"].value, d.get("brand"), d.get("model"),
                              d.get("color"), d["description"], d.get("distinctive_features"))
    embedding = get_embedding(text)
    report = LostReport(**d, embedding=embedding)
    db.add(report)
    db.flush()
    print(f"  Created lost report: {d['description'][:45]}...")

db.commit()

found_data = [
    {
        "reporter_id": officer.id,
        "category": DeviceCategory.mobile_phone,
        "brand": "Samsung", "model": "Galaxy S23", "color": "Black",
        "description": "Black Samsung phone found on study desk, has red case and cat sticker",
        "found_location": "Main Library, Reading Room",
        "found_datetime": datetime.utcnow() - timedelta(hours=4),
        "custody_location": "Security Office, Cabinet 3",
        "custody_officer_id": officer.id,
        "custody_taken_at": datetime.utcnow() - timedelta(hours=3),
    },
    {
        "reporter_id": brian.id,
        "category": DeviceCategory.laptop,
        "brand": "HP", "color": "Silver", "model": None,
        "description": "Silver laptop found in computer lab, has university engineering sticker",
        "found_location": "Engineering Block C, Lab 2",
        "found_datetime": datetime.utcnow() - timedelta(hours=8),
    },
]

for d in found_data:
    text = build_device_text(d["category"].value, d.get("brand"), d.get("model"),
                              d.get("color"), d["description"])
    embedding = get_embedding(text)
    report = FoundReport(**d, embedding=embedding)
    db.add(report)
    db.flush()
    print(f"  Created found report: {d['description'][:45]}...")

db.commit()

print("\n✅ Seed complete!")
print("\nDemo login credentials (all pre-verified):")
print("  Admin:   admin@university.ac.ke / admin123")
print("  Officer: officer@staff.ac.ke / officer123")
print("  Student: alice@student.ac.ke / student123")
print("\nMailHog inbox: http://localhost:8025")
print("Allowed domains: university.ac.ke, student.ac.ke, staff.ac.ke")
