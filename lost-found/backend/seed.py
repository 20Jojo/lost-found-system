"""
Seed script — creates demo users and sample reports for presentation.
Run: python seed.py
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

# Users
users_data = [
    {"full_name": "Admin User", "email": "admin@university.ac.ke", "password": "admin123", "role": UserRole.admin, "student_id": None},
    {"full_name": "Officer James Mwangi", "email": "officer@university.ac.ke", "password": "officer123", "role": UserRole.security_officer, "student_id": None},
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
        )
        db.add(user)
        db.flush()
        created_users[u["email"]] = user
        print(f"  Created user: {u['email']}")
    else:
        created_users[u["email"]] = existing

db.commit()

alice = created_users["alice@student.ac.ke"]
brian = created_users["brian@student.ac.ke"]
carol = created_users["carol@student.ac.ke"]
officer = created_users["officer@university.ac.ke"]

# Sample Lost Reports
lost_data = [
    {
        "reporter_id": alice.id,
        "category": DeviceCategory.mobile_phone,
        "brand": "Samsung",
        "model": "Galaxy S23",
        "color": "Black",
        "description": "Black Samsung Galaxy S23 with a cracked screen protector and red phone case",
        "distinctive_features": "Sticker of a cat on the back cover",
        "last_seen_location": "Main Library, 2nd Floor Study Area",
        "last_seen_datetime": datetime.utcnow() - timedelta(hours=5),
    },
    {
        "reporter_id": brian.id,
        "category": DeviceCategory.laptop,
        "brand": "HP",
        "model": "EliteBook 840",
        "color": "Silver",
        "description": "Silver HP EliteBook 840 laptop, engineering faculty sticker on lid",
        "distinctive_features": "Scratch on bottom right corner",
        "last_seen_location": "Engineering Computer Lab, Block C",
        "last_seen_datetime": datetime.utcnow() - timedelta(hours=10),
    },
    {
        "reporter_id": carol.id,
        "category": DeviceCategory.headphones,
        "brand": "Sony",
        "model": "WH-1000XM5",
        "color": "White",
        "description": "White Sony noise-cancelling headphones in original black case",
        "distinctive_features": None,
        "last_seen_location": "Student Cafeteria near Block A",
        "last_seen_datetime": datetime.utcnow() - timedelta(hours=2),
    },
]

created_lost = []
for d in lost_data:
    text = build_device_text(d["category"].value, d.get("brand"), d.get("model"), d.get("color"), d["description"], d.get("distinctive_features"))
    embedding = get_embedding(text)
    report = LostReport(**d, embedding=embedding)
    db.add(report)
    db.flush()
    created_lost.append(report)
    print(f"  Created lost report: {d['description'][:40]}...")

db.commit()

# Sample Found Reports
found_data = [
    {
        "reporter_id": officer.id,
        "category": DeviceCategory.mobile_phone,
        "brand": "Samsung",
        "model": "Galaxy S23",
        "color": "Black",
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
        "brand": "HP",
        "color": "Silver",
        "model": None,
        "description": "Silver laptop found in computer lab, has university engineering sticker",
        "found_location": "Engineering Block C, Lab 2",
        "found_datetime": datetime.utcnow() - timedelta(hours=8),
    },
]

for d in found_data:
    text = build_device_text(d["category"].value, d.get("brand"), d.get("model"), d.get("color"), d["description"])
    embedding = get_embedding(text)
    report = FoundReport(**d, embedding=embedding)
    db.add(report)
    db.flush()
    print(f"  Created found report: {d['description'][:40]}...")

db.commit()

print("\n✅ Seed complete!")
print("\nDemo login credentials:")
print("  Admin:   admin@university.ac.ke / admin123")
print("  Officer: officer@university.ac.ke / officer123")
print("  Student: alice@student.ac.ke / student123")
