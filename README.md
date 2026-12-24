# TravAI by Nexgile — Luxury AI-Powered Travel & Hospitality Platform

An enterprise-grade, editorial hospitality management & travel discovery platform built with **React + Vite + Tailwind CSS** on the frontend and **FastAPI + SQLAlchemy + SQLite + JWT + Google Gemini API** on the backend.

> Crafted with a quiet-luxury aesthetic inspired by Aman Resorts, Four Seasons, Airbnb Luxe, Apple, and Linear — combining warm-ivory editorial hospitality experiences with a refined deep-forest enterprise workspace.

---

## Live Local URLs

| Service | URL |
|---|---|
| **TravAI Frontend Portal** | `http://127.0.0.1:5173` |
| **FastAPI Backend API** | `http://127.0.0.1:8000` |
| **Interactive Swagger Docs** | `http://127.0.0.1:8000/docs` |
| **API Health Check** | `http://127.0.0.1:8000/health` |

*(Vite automatically proxies `/api` and `/health` requests to `http://127.0.0.1:8000`.)*

---

## Technology Stack

### Frontend
| Technology | Purpose |
|---|---|
| **React 18** | Component-driven UI architecture |
| **Vite 6** | Fast dev server, HMR, API proxy, and production bundler |
| **Tailwind CSS 3.4** | Custom luxury design tokens (colors, typography, spacing, shadows) |
| **React Router DOM 6** | Client-side routing and role-based protected routes |
| **Axios** | HTTP client with JWT request/response interceptors |
| **Recharts 2.15** | Area, bar, composed, and donut charts with custom dark tooltips |
| **Lucide React** | Consistent, refined iconography |
| **Google Fonts** | `Playfair Display`, `Cormorant Garamond`, and `Manrope` |

### Backend
| Technology | Purpose |
|---|---|
| **Python 3.12** | Backend runtime |
| **FastAPI** | Modular REST API framework with automatic OpenAPI/Swagger docs |
| **Uvicorn** | ASGI web server |
| **SQLAlchemy 2.0** | ORM with relational foreign keys across 17 normalized tables |
| **SQLite** | Embedded local database with automatic idempotent seeding |
| **Pydantic 2** | Request/response validation and serialization schemas |
| **PyJWT** | Stateless JWT token creation and verification |
| **bcrypt** | Salted password hashing |
| **Google Gen AI SDK (`google-genai`)** | Live Gemini integration (`gemini-3.5-flash-lite`) with rule-based fallback |
| **python-dotenv** | Secure `.env` configuration management |

### Architecture Highlights
- **Authentication & RBAC:** JWT bearer auth enforced on the backend for `admin`, `staff`, and `guest` roles.
- **CSV Reporting:** Streaming CSV generation for bookings and property revenue reports.
- **No Unnecessary Infrastructure:** No Flask, Django, PostgreSQL, Docker, or Redis required for local execution.

---

## Demo Login Credentials

One-click **Director / Staff / Guest** demo buttons are available directly on `/login`.

| Role | Email | Password | Access Level |
|---|---|---|---|
| **Administrator (Portfolio Director)** | `admin@nexgile-travai.com` | `Admin@123` | Full property/room CRUD, pricing engine & overrides, analytics, CSV exports, RBAC users & audit logs |
| **Hotel Staff** | `staff@nexgile-travai.com` | `Staff@123` | Reservations, check-in/out, room status updates, housekeeping, guest profiles, service requests |
| **Guest / Traveler** | `guest@nexgile-travai.com` | `Guest@123` | Travel Marketplace, create/cancel own stays, live AI Concierge & Itinerary Atelier |

---

## Design System & Visual Identity

### Curated Luxury Palette
| Token | Hex | Usage |
|---|---|---|
| **Deep Forest Green** | `#142D26` | Primary CTAs, flagship highlights, featured revenue panels |
| **Dark Charcoal** | `#151917` | Slim collapsible navigation rail, chart tooltips, toast surfaces |
| **Warm Ivory** | `#F8F5EE` | Primary canvas & calm editorial surfaces |
| **Champagne Gold** | `#C5A46D` | Premium CTAs, active rail indicators, sparse luxury accents |
| **Muted Sage** | `#A4B3A5` | Secondary nav items, availability indicators |
| **Soft Stone** | `#E7E3DA` | Hairline borders, dividers, subtle surface framing |
| **Primary Ink** | `#202822` | Body copy & headings |
| **Secondary Muted** | `#747D75` | Captions, metadata, helper labels |

### Typography & Motion
- **Display / Editorial Headings:** `Playfair Display` & `Cormorant Garamond` (used selectively)
- **Interface, Forms, Tables & Financials:** `Manrope` with `tabular-nums`
- **Interactions:** Subtle 150–250ms transitions, `prefers-reduced-motion` compliant, skeleton loading states, slide-over drawers, and global `Ctrl+K` / `⌘K` Command Palette.

### Bundled Local Architectural Imagery
High-resolution editorial assets live in `frontend/public/images/` (`hero-resort.jpg`, `suite-luxury.jpg`, `login-courtyard.jpg`), paired with graceful SVG fallbacks so the UI always looks refined even offline.

---

## Core Modules & Pages

1. **Cinematic Split-Screen Login (`/login`)** — Full-height twilight heritage courtyard photography, password visibility toggle, guest registration, and one-click demo access.
2. **Hospitality Command Center (`/`)** — Asymmetric bento-grid overview with real SQLite metrics (revenue trajectory area chart, room allocation donut, upcoming arrivals/departures, sanctuary comparison, actionable brief, recent reservation activity) plus a bespoke Guest Portal view.
3. **Property Collection (`/properties`)** — Editorial photography cards, Grid/List toggle, amenity icons, Property Details slide-over drawer, and full Admin CRUD.
4. **Rooms & Care (`/rooms`)** — Suite photography grid & table views, category/status filters, inline status updates, CRUD modals, and Housekeeping/Maintenance task management.
5. **5-Step Reservation Experience (`/reservations`)** — Progress stepper (`Dates → Suite → Guest → Review → Confirmed`), sticky live booking summary sidebar, backend overlap validation (`HTTP 409 Conflict`), check-in/out/cancel workflow, Stay Timeline slide-over drawer, invoice folio modal, and downloadable confirmation receipt.
6. **Revenue Studio (`/revenue`)** — Interactive **Rate Simulator** (occupancy, base rate, lead-time sliders + weekend/peak-season toggles), clearly labeled rule-based pricing engine, 3-month moving-average statistical demand forecast, approve/reject controls, and Manual Rate Override slide-over drawer.
7. **AI Concierge (`/concierge`)** — Live **Google Gemini** (`gemini-3.5-flash-lite`) private travel desk grounded on real SQLite sanctuaries/suites/rates, curated prompt cards, structured responses, persistent SQLite chat history, plus the **Itinerary Atelier** featuring preference chips, visual day-wise timeline, expense breakdown, and copy-to-clipboard.
8. **Travel Marketplace (`/marketplace`)** — Cinematic destination hero with floating search bar, featured destination filters, `localStorage` favorites, hotel detail slide-over drawer with instant booking, plus simulated packages, local experiences, and private transfers.
9. **Guest Relations (`/guests`)** — Searchable CRM directory, Guest Profile slide-over drawer (loyalty membership card & stay history), service request status workflow (`Open → In Progress → Resolved`), and guest reviews with sentiment analysis.
10. **Analytics & Reports (`/analytics`)** — Minimal luxury area/bar/donut charts with custom dark charcoal tooltips, **Live Suite Occupancy Heatmap**, date & property filters, and one-click **Bookings CSV** / **Revenue CSV** exports.
11. **Settings & Governance (`/settings`)** — Account & role profile, live platform/AI engine health, Admin RBAC user directory, and system audit trail.

---

## Project Structure

```text
nexgile-travai/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, lifespan DB init & seeding
│   │   ├── config.py            # Environment config (.env)
│   │   ├── database.py          # SQLAlchemy SQLite engine & session
│   │   ├── models.py            # 17 normalized SQLite ORM models
│   │   ├── schemas.py           # Pydantic request/response schemas
│   │   ├── auth.py              # bcrypt hashing, JWT tokens, RBAC guards
│   │   ├── seed.py              # Idempotent demo data seeder
│   │   ├── routers/             # Modular FastAPI routers
│   │   │   ├── auth_router.py
│   │   │   ├── properties_router.py
│   │   │   ├── bookings_router.py
│   │   │   ├── analytics_router.py
│   │   │   └── marketplace_router.py
│   │   └── services/
│   │       ├── pricing_service.py   # Rule-based pricing & moving-average forecast
│   │       └── ai_service.py        # Gemini API + rule-based demo fallback
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── public/images/           # Local bespoke editorial hospitality photography
│   ├── src/
│   │   ├── components/          # UI design system & Ctrl+K CommandPalette
│   │   ├── context/             # AuthContext & ToastContext
│   │   ├── layouts/             # Slim collapsible rail DashboardLayout
│   │   ├── lib/images.js        # Image resolver & offline SVG fallback
│   │   ├── pages/               # 11 redesigned luxury views
│   │   └── services/api.js      # Axios client with JWT interceptor & CSV helper
│   ├── package.json
│   ├── tailwind.config.js       # Luxury color & typography tokens
│   └── vite.config.js           # Dev proxy (/api, /health -> :8000)
├── .gitignore
└── README.md
```

---

## Setup & Startup (Windows PowerShell)

### 1. Start the Backend (Port 8000)

```powershell
cd nexgile-travai\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env   # Add your GEMINI_API_KEY if using live AI
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

SQLite (`nexgile_travai.db`) initializes automatically on startup with idempotent seeding:
- `3` demo users (admin, staff, guest)
- `5` hotel sanctuaries & `30` rooms/suites
- `20` guest profiles & `50` historical/active reservations
- `5` pricing rules, `30` pricing recommendations, `8` service requests, `6` housekeeping tasks
- `12` reviews, `5` travel packages, `8` attractions, notifications & audit logs

### 2. Start the Frontend (Port 5173)

In a second PowerShell window:

```powershell
cd nexgile-travai\frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

Open **`http://127.0.0.1:5173`**.

### 3. Production Frontend Build

```powershell
cd nexgile-travai\frontend
npm run build
```

---

## Gemini AI Configuration

Set your key in `backend/.env` (never commit `.env` or expose keys in frontend code):

```env
GEMINI_API_KEY=your_google_ai_studio_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

- Uses the official **`google-genai`** Python SDK.
- If `GEMINI_API_KEY` is blank or the API is unreachable, the AI Concierge, Itinerary Generator, and Review Sentiment Analyzer automatically fall back to a clearly labeled **Rule-based Demo Fallback** grounded on live SQLite data.

---

## Backend API Overview

- **Auth & System:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `GET /api/users`, `GET /api/notifications`, `GET /api/audit-logs`, `GET /health`
- **Portfolio & Care:** CRUD `/api/properties`, CRUD `/api/rooms`, `PATCH /api/rooms/{id}/status`, `/api/housekeeping`
- **Reservations & Guests:** `GET /api/availability`, CRUD `/api/bookings`, `POST /api/bookings/{id}/check-in`, `check-out`, `cancel`, `GET /api/bookings/{id}/invoice`, `/api/guests`, `/api/service-requests`, `/api/reviews`
- **Revenue & Analytics:** `GET /api/dashboard`, `GET /api/analytics`, `GET /api/reports/bookings.csv`, `GET /api/reports/revenue.csv`, `/api/pricing/rules`, `POST /api/pricing/generate`, `/api/pricing/recommendations`, `POST /api/pricing/recommendations/{id}/decide`, `GET /api/pricing/forecast`
- **Marketplace & AI:** `/api/marketplace/hotels`, `/packages`, `/attractions`, `/transportation`, `GET /api/concierge/status`, `GET/POST/DELETE /api/concierge/history|chat`, `GET/POST/DELETE /api/itineraries`

---

## Transparency & Scope Notes

- **Security:** Backend enforces JWT verification and role-based access control (`401`/`403`) on all protected routes. Passwords are salted and hashed with `bcrypt`.
- **Payments:** Simulated only — no live payment gateway is integrated.
- **Pricing & Forecasting:** Explicitly labeled as **rule-based** dynamic pricing and **3-month moving average** statistical forecasting (not a trained ML model).
- **Travel Marketplace External Inventory:** Hotels and rooms reflect live SQLite records; packages, local experiences, and transfers are clearly labeled **simulated demonstration inventory** (no live airline, OTA, or GDS APIs).


<img width="1319" height="622" alt="image" src="https://github.com/user-attachments/assets/284510da-0c11-4680-9696-f1d1a48ab72e" />

<img width="1325" height="654" alt="image" src="https://github.com/user-attachments/assets/d3faff7b-4fbe-4f8d-9bf8-71c5247d973f" />

<img width="1329" height="737" alt="image" src="https://github.com/user-attachments/assets/6199b724-e256-4d3b-9bc8-1dbb39d7ea87" />

<img width="1343" height="669" alt="image" src="https://github.com/user-attachments/assets/65599d2c-0a5f-4236-968d-e67c4f4c1759" />

<img width="1335" height="611" alt="image" src="https://github.com/user-attachments/assets/cb61c9c2-f5ed-450d-9200-23e15d306798" />

## Author

- **anjum azra** — `pathananjum2006@gmail.com`




