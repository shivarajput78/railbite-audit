# RailBite Audit — Railway Food Quality & Hygiene Audit Platform

An industry-grade, dark-UI passenger food-feedback and catering compliance platform built with **Next.js (App Router + TypeScript)** and a **polyglot dual-database architecture (PostgreSQL + MongoDB)**.

Passengers scan QR codes printed on authorized railway meal packaging to verify kitchen authenticity, report hygiene issues with camera/uploaded food evidence photos, and track real-time resolutions — while Railway Quality Control teams triage complaints, inspect photo evidence, issue penalties, and manage vendor compliance through a centralized command dashboard.

---

## Core Features

### 1. Passenger QR Packaging Verification (`/`, `/scan/[qrCode]`)
- **Live Camera QR Scanner & Image Decoder**: Uses `getUserMedia` + `jsQR` to scan QR labels directly from a phone camera or uploaded QR PNG/JPEG images, alongside manual packet lookup.
- **Instant Authenticity & Shelf-Life Check**: Verifies QR tokens against PostgreSQL `packaging_batches`, displaying authorized vendor name, FSSAI license, IRCTC empanelment ID, kitchen unit, prep timestamp, and **expired-batch safety alerts**.
- **Food Photo Evidence & Multi-Axis Audit Form**:
  - 4-dimension ratings (`Cleanliness & Hygiene`, `Tamper Seal Integrity`, `Freshness & Taste`, `Serving Temperature`).
  - Quick-tap hygiene violation tags (`Broken Tamper Seal`, `Foreign Particle`, `Stale Odor`, `Pest Contamination`, etc.).
  - Client-side optimized food evidence upload (up to 3 photos, SHA-256 hashed in MongoDB).
  - Automatic hygiene score calculation (`0–100`) and severity auto-escalation (`LOW` → `CRITICAL`).

### 2. Public Complaint Tracker (`/track`)
- Passengers receive a unique tracking ticket (`AUD-XXXXXX`) and can inspect live status transitions (`OPEN` → `UNDER_REVIEW` → `ACTION_TAKEN` → `RESOLVED`), official inspector resolutions, and action logs.

### 3. Centralized Railway Quality Command (`/dashboard`)
- **Role-Based Authentication (`/login`)**: Protected via HMAC-SHA256 JWT `httpOnly` cookies (`jose`) + `bcryptjs` password hashing and Next.js `middleware.ts`.
  - Roles: `ADMIN`, `INSPECTOR`, `SUPERVISOR`.
- **Analytics & Triage Queue**: Live KPIs, hygiene violation breakdown, railway zone scores, and real-time search/filtering by status, severity, train, or vendor.
- **Dual-DB Case Inspector (`/dashboard/cases/[id]`)**: Side-by-side view of MongoDB passenger evidence photos (with lightbox zoom & SHA-256 verification) and PostgreSQL enforcement actions (status transitions, severity escalation, inspector assignment, show-cause/penalty flags, immutable `audit_actions` timeline).
- **Authorized QR Batch Studio (`/dashboard/qr-generator`)**: Generate and download printable PNG QR codes for new meal batches.
- **Vendor Compliance Directory (`/dashboard/vendors`)**: Monitor FSSAI licenses, rolling compliance scores, and toggle vendor authorization (`ACTIVE`, `WATCHLIST`, `SUSPENDED`).

---

## Dual-Database Architecture (PostgreSQL + MongoDB)

| Layer | Database | Stored Entities & Responsibility |
| :--- | :--- | :--- |
| **Relational Core** | **PostgreSQL** (`pg`) | `users`, `trains`, `vendors`, `packaging_batches`, `audit_cases`, `audit_actions` — ACID transactions, foreign-key integrity, FSSAI compliance scores, SLA status workflows, and immutable audit logs. |
| **Evidence & Feedback Vault** | **MongoDB** (`mongodb`) | `passenger_feedbacks` — Unstructured passenger comments, multi-axis ratings, variable `hygieneFlags[]`, device metadata, and embedded `images[]` with SHA-256 hashes. Linked 1:1 via `feedback_doc_id`. |

> **Local Development Resilience**: When `DATABASE_URL` and `MONGODB_URI` are running, all reads/writes hit PostgreSQL and MongoDB directly (with automatic schema creation, indexes, and idempotent seed data). If local DB services are offline and `ALLOW_DEMO_FALLBACK=true` is set in `.env.local`, the platform falls back transparently to `.data/railbite-demo.json` and displays `DEMO` status in `/api/health`. Set `ALLOW_DEMO_FALLBACK=false` in production.

---

## Tech Stack

- **Framework**: Next.js 15 (App Router), React 19, TypeScript 5
- **Styling**: Tailwind CSS v4 (custom dark command-center design system)
- **Databases**: PostgreSQL (`pg`) + MongoDB (`mongodb`)
- **Auth & Security**: `jose` (JWT), `bcryptjs`, `zod` input validation, security headers
- **QR Tooling**: `qrcode` (server generation), `jsqr` (client camera & image decoding)
- **Testing**: Vitest + `pg-mem`

---

## Setup & Installation

### Option A: Docker Compose (Recommended — Full Stack with PostgreSQL + MongoDB)

```bash
docker compose up --build -d
```

App will be available at `http://localhost:3000` with PostgreSQL on `:5432` and MongoDB on `:27017`.

### Option B: Local Development

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment**:
   ```bash
   cp .env.example .env.local
   ```
   Update `DATABASE_URL` and `MONGODB_URI` in `.env.local` to point to your PostgreSQL and MongoDB instances.

3. **Seed databases (optional — auto-seeds on first request)**:
   ```bash
   npm run db:seed
   ```

4. **Run development server**:
   ```bash
   npm run dev
   ```

5. **Run verification checks**:
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```

---

## Evaluation Credentials

Use the quick-fill buttons on `/login` or sign in manually:

| Role | Email | Password | Zone / Badge |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@railbite.in` | `Admin@123` | `HQ-RB` / `HQ-CFSO-001` |
| **Inspector** | `inspector@railbite.in` | `Inspector@123` | `NR` / `NR-INSP-104` |
| **Supervisor** | `supervisor@railbite.in` | `Supervisor@123` | `WR` / `WR-SUP-219` |

### Sample QR Codes & Tickets
- **Fresh Meal QR**: `RB-2026-NDLS-001`, `RB-2026-MMCT-002`, `RB-2026-HWH-003`
- **Expired Meal QR Alert**: `RB-2026-SBC-004`
- **Sample Tracking Tickets**: `AUD-409K8M`, `AUD-712P3X`, `AUD-284T9Q`, `AUD-915J2R`

---

## API Overview

| Endpoint | Method | Auth | Description |
| :--- | :--- | :--- | :--- |
| `/api/health` | `GET` | Public | Live PostgreSQL & MongoDB health and latency check |
| `/api/qr/verify?code=...` | `GET` | Public | Verify packaging QR token & increment scan counter |
| `/api/qr/samples` | `GET` | Public | List sample batches with generated QR PNG data URLs |
| `/api/feedback` | `POST` | Public | Submit passenger ratings, flags, and food photos (Mongo + PG) |
| `/api/tickets/[ticketNumber]` | `GET` | Public | Track passenger complaint status and action log |
| `/api/auth/login` | `POST` | Public | Authenticate quality officer & set `httpOnly` JWT cookie |
| `/api/admin/dashboard` | `GET` | Officer | Fetch KPI metrics, analytics, and filtered audit queue |
| `/api/admin/cases/[id]` | `GET` / `PATCH` | Officer | Inspect case + MongoDB photos or record enforcement decision |
| `/api/admin/batches` | `GET` / `POST` | Officer | List or create authorized QR packaging batches |
| `/api/admin/vendors` | `GET` | Officer | List vendors with compliance scores & open case counts |
| `/api/admin/vendors/[id]` | `PATCH` | Admin/Sup | Update vendor status (`ACTIVE`, `WATCHLIST`, `SUSPENDED`) |
