# FindIt — Intelligent Lost & Found System

A full-stack AI-powered platform for institutional lost and found management, featuring a real NLP-based matching engine using `sentence-transformers`.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, Tailwind CSS, Zustand, TanStack Query, Recharts |
| Backend | FastAPI (Python), SQLAlchemy, Alembic |
| Database | PostgreSQL 16 |
| ML Engine | sentence-transformers (`all-MiniLM-L6-v2`), scikit-learn |
| Auth | JWT (access + refresh tokens), bcrypt |
| Deployment | Docker, Docker Compose |

---

## Features

### Core Functionality
- **Lost Device Reporting** — structured form with category, brand, model, color, location, time
- **Found Device Reporting** — submit found items with optional photos
- **AI Matching Engine** — automatically compares lost and found reports using:
  - Semantic text similarity (sentence-transformers embeddings + cosine similarity)
  - Device category matching (hard constraint)
  - Time proximity scoring
  - Location keyword overlap
  - Brand/model matching
  - Color matching
- **Match Confidence Scores** — 0–100% score with full breakdown per factor
- **Security Officer Review** — approve or reject matches with notes
- **Custody Tracking** — record device custody location and officer
- **Device Return Confirmation** — close the case when device is returned

### Roles
| Role | Permissions |
|------|-------------|
| Student | Report lost/found, view own reports and matches |
| Security Officer | All above + review matches, take custody, confirm returns |
| Admin | All above + manage users, change roles |

---

## Quick Start (Local Development)

### Prerequisites
- Python 3.11+
- Node.js 20+
- PostgreSQL running locally (or use Docker)

### 1. Clone and set up backend

```bash
cd backend
python -m venv venv
source venv/bin/activate       # Windows: venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env
# Edit .env — set your DATABASE_URL and SECRET_KEY

uvicorn app.main:app --reload --port 8000
```

### 2. Seed demo data

```bash
cd backend
python seed.py
```

This creates:
- `admin@university.ac.ke` / `admin123`
- `officer@university.ac.ke` / `officer123`
- `alice@student.ac.ke` / `student123`

Plus 3 lost reports, 2 found reports, and runs the matcher to generate matches.

### 3. Set up frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`

---

## Docker (Full Stack)

```bash
docker-compose up --build
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:8000`
- API Docs: `http://localhost:8000/api/docs`

---

## API Documentation

Interactive API docs available at `/api/docs` (Swagger UI) and `/api/redoc`.

### Key Endpoints

```
POST   /api/auth/register
POST   /api/auth/login
GET    /api/auth/me

GET    /api/lost-reports
POST   /api/lost-reports
GET    /api/lost-reports/{id}

GET    /api/found-reports
POST   /api/found-reports
GET    /api/found-reports/{id}
POST   /api/found-reports/{id}/take-custody

GET    /api/matches
GET    /api/matches/{id}
POST   /api/matches/{id}/review
POST   /api/matches/{id}/confirm-return

GET    /api/admin/stats
GET    /api/admin/users
```

---

## ML Matching Engine

Located at `backend/app/services/matching.py`.

### How it works

1. When a lost or found report is submitted, the system generates a **sentence embedding** from the device description using `all-MiniLM-L6-v2`
2. The new report is compared against all existing reports on the opposite side
3. For each pair, a **weighted match score** is computed:

| Factor | Weight | Method |
|--------|--------|--------|
| Text similarity | 35% | Cosine similarity of sentence embeddings |
| Category match | 20% | Exact match (hard block if different) |
| Time proximity | 15% | Decay function over hours |
| Location overlap | 15% | Keyword intersection |
| Brand/Model | 10% | String matching |
| Color | 5% | Exact/partial string match |

4. Matches scoring ≥ 0.50 are stored and flagged for review
5. Security officers see the full breakdown and make the final human decision

---

## Project Structure

```
lost-found/
├── backend/
│   ├── app/
│   │   ├── api/routes/       # auth, lost_reports, found_reports, matches, admin
│   │   ├── core/             # config, security (JWT)
│   │   ├── db/               # SQLAlchemy session
│   │   ├── models/           # User, LostReport, FoundReport, Match, AuditLog
│   │   ├── schemas/          # Pydantic schemas
│   │   ├── services/         # matching.py (ML engine)
│   │   └── main.py
│   ├── seed.py
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/       # layout (Sidebar, AppLayout), ui (shared components)
│   │   ├── lib/              # api.js (axios client), utils.js
│   │   ├── pages/            # all page components
│   │   ├── store/            # authStore.js (Zustand)
│   │   └── App.jsx
│   ├── Dockerfile
│   └── nginx.conf
└── docker-compose.yml
```

---

## Demo Walkthrough (For Presentation)

1. **Login as Student** → submit a lost phone report
2. **Login as another Student** → submit a found phone report with similar description
3. **Watch the match score** appear automatically on the Matches page
4. **Login as Security Officer** → review the match, check score breakdown, approve it
5. **Confirm device return** → case closed, status updates to Resolved
6. **Login as Admin** → view dashboard stats, manage users

---

## Notes for University Submission

- The matching engine uses real NLP — not mock/hardcoded scores
- All data persists in PostgreSQL with full relational integrity
- Role-based access control is enforced server-side, not just UI-level
- JWT access tokens expire in 60 minutes; refresh tokens in 7 days
- All API endpoints return proper HTTP status codes and validation errors
