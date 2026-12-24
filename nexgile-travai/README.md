# Nexgile-TravAI — AI-Powered Travel & Hospitality Management Portal

An enterprise-style full-stack MVP built with **React + Vite + Tailwind CSS** on the frontend and **FastAPI + SQLAlchemy + SQLite + JWT + Gemini API** on the backend.

## Seeded Demo Accounts

| Role | Email | Password | Permissions |
|------|-------|----------|-------------|
| **Administrator** | `admin@nexgile-travai.com` | `Admin@123` | Full CRUD on properties, rooms, pricing rules/overrides, analytics, CSV exports, users, audit logs |
| **Hotel Staff** | `staff@nexgile-travai.com` | `Staff@123` | Manage bookings, check-in/check-out, room statuses, housekeeping, guest profiles, service requests |
| **Guest / Traveler** | `guest@nexgile-travai.com` | `Guest@123` | Browse Travel Marketplace, create/cancel own bookings, use AI Concierge & Itinerary Generator |

One-click demo sign-in buttons are available directly on the `/login` page.

---

## Project Structure

```
nexgile-travai/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI entry point, CORS, lifespan seeding
│   │   ├── config.py            # Environment settings (.env)
│   │   ├── database.py          # SQLAlchemy SQLite setup
│   │   ├── models.py            # 17 normalized SQLite ORM tables
│   │   ├── schemas.py           # Pydantic request/response schemas
│   │   ├── auth.py              # bcrypt hashing, JWT tokens, RBAC guards
│   │   ├── seed.py              # Idempotent demo data seeding
│   │   ├── routers/             # Modular API routers
│   │   └── services/            # Rule-based pricing & Gemini AI concierge
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/          # Reusable UI primitives (Modal, KPI, Badges)
│   │   ├── context/             # AuthContext & ToastContext
│   │   ├── layouts/             # Collapsible dark navy DashboardLayout
│   │   ├── pages/               # Overview, Properties, Rooms, Reservations, Revenue, Marketplace, Concierge, Guests, Analytics, Settings
│   │   └── services/api.js      # Axios client with JWT interceptor & CSV export
│   ├── package.json
│   └── vite.config.js
└── README.md
```

---

## Quick Start (Windows PowerShell)

### 1. Backend (FastAPI on port 8000)

```powershell
cd nexgile-travai\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env   # Optional: add GEMINI_API_KEY & GEMINI_MODEL
uvicorn app.main:app --reload --port 8000
```

- API Health: `http://127.0.0.1:8000/health`
- Interactive Swagger Docs: `http://127.0.0.1:8000/docs`
- SQLite database (`nexgile_travai.db`) initializes and seeds automatically on first launch (idempotent — restarts do not duplicate data).

### 2. Frontend (React + Vite on port 5173)

Open a second PowerShell terminal:

```powershell
cd nexgile-travai\frontend
npm install
npm run dev
```

Open **`http://127.0.0.1:5173`** in your browser. Vite proxies `/api` and `/health` requests straight to `http://127.0.0.1:8000`.

---

## Optional: Enable Live Gemini AI Concierge

Edit `backend/.env`:

```env
GEMINI_API_KEY=your_google_ai_studio_key
GEMINI_MODEL=gemini-2.0-flash
```

Restart the backend server. When `GEMINI_API_KEY` is omitted or unreachable, the AI Concierge, Itinerary Generator, and Review Sentiment Analyzer automatically switch to a clearly labeled **Rule-based Demo Fallback** grounded on live SQLite inventory. API keys are never exposed in frontend code.

---

## Key Features & Transparency Notes

- **Database**: 17 SQLAlchemy SQLite tables seeded with 5 properties, 30 rooms, 20 guests, 50 bookings, payments, pricing rules/recommendations, service requests, housekeeping tasks, reviews, travel packages, attractions, notifications, and audit logs.
- **Reservation Validation**: Backend enforces date checks (`check_out > check_in`, no past dates), room capacity limits, and date-based overlap prevention returning HTTP `409 Conflict` on double-booking attempts.
- **Payments**: Simulated only (no live payment gateway integrated). Invoices include clear simulated billing notices.
- **Dynamic Pricing & Forecasting**: Explicitly labeled **rule-based** pricing (`occupancy > 80%` → +20%, `occupancy < 30%` → −10%, weekend → +15%, peak season → +25%, short lead time → +8%) clamped to per-room min/max limits, plus a **3-month moving average** statistical demand forecast (no trained ML model claimed).
- **Travel Marketplace**: Real hotel/room inventory from SQLite; travel packages, attractions, and transportation options are clearly labeled **simulated external demo inventory** (no live airline/OTA/GDS APIs).
