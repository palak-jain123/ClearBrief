# ClearBrief — AI-Powered Project Brief Reviewer

**Hackathon Team:** Team Zoro  
**Core Rule:** *Never present assumptions as confirmed facts. Always show what is unclear or missing.*

ClearBrief turns messy, incomplete client requests copied from WhatsApp, email, or chat into structured, verifiable project briefs. It separates **Confirmed**, **Unclear**, and **Missing** requirements (with verbatim source quotes), flags vague expressions, generates tailored clarification questions, scores requirement completeness across 8 dimensions, and lets project owners send secure shareable links so clients can answer open questions directly.

---

## Implemented Features

1. **Requirement Input (`/analyze`)** — Large message input, message-source selector, Clear button, curated example requests (including `"Build a modern website quickly for my business."`), and manual AI vs. rule-based fallback toggle.
2. **Intelligent Requirement Analysis (`/results`)** — Classifies details into **CONFIRMED**, **UNCLEAR**, and **MISSING**, attaching verbatim source phrases checked programmatically against the raw input (`sourceVerified`).
3. **Vague-Word Detection** — Highlights subjective terms directly in the message (`modern`, `simple`, `user-friendly`, `fast`, `quickly`, `attractive`, `professional`, `ASAP`, `easy to use`, `soon`, `affordable`, etc.), explaining why each term is risky and suggesting a concrete question.
4. **AI Clarification Question Generator** — Produces natural, prioritised, context-aware questions mapped to each unresolved requirement dimension.
5. **Structured Project Brief Generator** — Builds a complete 13-section brief (overview, objectives, audience, confirmed/unclear/missing requirements, functional, design, content, budget, timeline, deliverables, open questions). Unknown fields explicitly display **"To be confirmed"** instead of assumptions.
6. **Editable Project Brief (`/projects/:id`)** — Edit every brief field, add/remove requirements, move items between Confirmed/Unclear/Missing, add/edit/update question statuses, add private owner notes, save to MongoDB, copy to clipboard, download Markdown (`.md`), or export print-styled PDF.
7. **Save & Manage Projects (`/projects`)** — MongoDB Atlas + Mongoose persistence with search, status filter, sort, open/edit, delete (with confirmation modal), and activity audit trail. Protected with JWT authentication and strict owner authorization.
8. **Shareable Client Clarification Links (`/clarify/:token`)** — Generate cryptographically secure 256-bit links (stored **SHA-256 hashed** in MongoDB) with configurable expiry (1–30 days), instant revocation, and zero-login client Q&A forms. Client answers automatically update the project brief, record verified client-sourced requirements, recalculate completeness, and update project status.
9. **Intelligent Completeness Checker** — Weighted 8-dimension evaluator (`Project Purpose`, `Target Audience`, `Pages & Features`, `Design Expectations`, `Content Requirements`, `Budget`, `Timeline`, `Deliverables`) with visual SVG ring gauge, dimension breakdown bars, unresolved blockers, and ranked next recommended questions. Never claims a brief is ready to build while critical gaps remain.

---

## Three Major Round 3 Improvements

1. **Advanced AI Requirement Understanding** — Modular Gemini API integration (`@google/genai`, `gemini-3.5-flash`) with strict Zod + `responseSchema` structured JSON validation, low temperature (`0.15`), prompt-injection isolation, verbatim source-quote verification, and a clearly labeled deterministic rule-based fallback.
2. **Client Collaboration** — Secure, expiring, revocable shareable links where clients submit missing answers straight into the owner's project brief without needing an account.
3. **Intelligent Completeness Checker** — Server-calculated 8-dimension readiness scorer that flags critical gaps, caps scores below 95% whenever unresolved items persist, and recommends the highest-impact follow-up questions.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 18, Vite 6, JavaScript, React Router, Lucide Icons, Responsive Custom CSS |
| **Backend** | Node.js (v20+ / v22), Express 4, Zod, Helmet, CORS, Express Rate Limit, Morgan |
| **Database** | MongoDB Atlas, Mongoose 8 (`User`, `Project`, `ShareLink`) |
| **Auth & Security** | JWT Bearer tokens, `bcryptjs` (12 rounds), SHA-256 hashed share tokens |
| **AI** | Google Gemini API via `@google/genai` (`gemini-3.5-flash`) + modular provider registry + rule-based fallback |
| **Deployment** | Vercel (Frontend) · Render (Backend) · MongoDB Atlas (Database) |

---

## Project Structure

```text
ClearBrief/
├── client/                  # React + Vite frontend (Vercel)
│   ├── src/api/client.js    # REST API wrapper
│   ├── src/components/      # Layout, CompletenessGauge, StatusBadge, VagueWordHighlight, Modals, Toast
│   ├── src/context/         # AuthContext (JWT state)
│   ├── src/pages/           # Landing, Auth, Dashboard, NewAnalysis, Results, BriefEditor, SavedProjects, ClientClarification
│   ├── src/utils/           # Examples & Markdown/PDF export helpers
│   ├── vercel.json          # SPA rewrite rule for Vercel
│   └── .env.example
├── server/                  # Node.js + Express + Mongoose API (Render)
│   ├── src/config/          # env.js, db.js
│   ├── src/models/          # User.js, Project.js, ShareLink.js
│   ├── src/middleware/      # auth.js, rateLimit.js, validate.js, errorHandler.js
│   ├── src/services/ai/     # Modular AI layer (geminiProvider, schema, promptBuilder, fallbackAnalyzer)
│   ├── src/services/        # completenessService.js
│   ├── src/controllers/     # auth, analysis, project, share controllers
│   ├── src/routes/          # REST API route definitions
│   ├── test/                # Automated Node test suite
│   └── .env.example
├── docs/
│   ├── ARCHITECTURE.md      # Technical architecture & security documentation
│   └── MIGRATION_NOTES.md   # Changes from the original browser-only plan
├── render.yaml              # Render deployment blueprint
└── .env.example             # Root environment overview
```

---

## Local Setup

### Prerequisites
- Node.js `v20+` (tested on `v22.15.0`)
- npm `v10+`
- MongoDB Atlas connection string (required for login & saving projects)
- Google Gemini API key from [Google AI Studio](https://aistudio.google.com/) (optional locally — without it, ClearBrief automatically uses the clearly labeled rule-based fallback analyzer)

### 1. Backend Setup

```bash
cd server
npm install
cp .env.example .env   # On Windows PowerShell: Copy-Item .env.example .env
```

Edit `server/.env`:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/clearbrief?retryWrites=true&w=majority
JWT_SECRET=your_random_secret_at_least_32_characters_long
AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash
```

Run backend tests and start the server:

```bash
npm test
npm run dev
```

API listens on `http://localhost:5000`. Health check: `GET http://localhost:5000/api/health`.

### 2. Frontend Setup

```bash
cd client
npm install
cp .env.example .env   # On Windows PowerShell: Copy-Item .env.example .env
npm run dev
```

Frontend runs on `http://localhost:5173` (proxying `/api` to `http://localhost:5000` in development).

---

## REST API Overview

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server, database, and AI provider status |
| `GET` | `/api/analyze/status` | Public | Current AI mode (`ai` or `fallback`) |
| `POST` | `/api/analyze` | Public (rate-limited) | Analyse a client message & return structured brief |
| `POST` | `/api/auth/register` | Public | Create account & return JWT |
| `POST` | `/api/auth/login` | Public | Sign in & return JWT |
| `GET` | `/api/auth/me` | JWT | Get authenticated user profile |
| `GET` | `/api/projects/stats` | JWT | Owner dashboard KPIs & recent projects |
| `GET` | `/api/projects` | JWT | List owner projects (`search`, `status`, `sort`) |
| `POST` | `/api/projects` | JWT | Save a new project brief to MongoDB |
| `GET` | `/api/projects/:id` | JWT (owner) | Get project details & share links metadata |
| `PUT` | `/api/projects/:id` | JWT (owner) | Update brief, requirements, questions & recompute score |
| `DELETE` | `/api/projects/:id` | JWT (owner) | Delete project & revoke/delete share links |
| `POST` | `/api/projects/:id/reanalyze` | JWT (owner) | Re-run analysis on original message |
| `POST` | `/api/projects/:id/share` | JWT (owner) | Create expiring secure client share link |
| `GET` | `/api/projects/:id/shares` | JWT (owner) | List project share links |
| `POST` | `/api/projects/:id/shares/:shareId/revoke` | JWT (owner) | Revoke a share link immediately |
| `GET` | `/api/share/:token` | Public (rate-limited) | Fetch safe client-facing clarification form |
| `POST` | `/api/share/:token/submit` | Public (rate-limited) | Submit client answers & update project brief |

---

## Deployment Guide

### 1. MongoDB Atlas
1. Create a free M0 cluster in [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Add a database user and allow network access (`0.0.0.0/0` for Render, or Render outbound IPs).
3. Copy the connection string into `MONGODB_URI`.

### 2. Backend on Render
1. Push this repository to GitHub.
2. In Render, create a **New Web Service** (or import `render.yaml`).
3. Set Root Directory to `server`, Build Command to `npm install`, Start Command to `npm start`, Health Check Path to `/api/health`.
4. Add environment variables: `NODE_ENV=production`, `CLIENT_URL=https://<your-vercel-app>.vercel.app`, `MONGODB_URI`, `JWT_SECRET`, `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash`.

### 3. Frontend on Vercel
1. In Vercel, import the same GitHub repository.
2. Set **Root Directory** to `client`, Framework Preset to **Vite**.
3. Add environment variable: `VITE_API_URL=https://<your-render-api>.onrender.com/api`.
4. Deploy. `client/vercel.json` automatically configures SPA rewrites for routes like `/clarify/:token`.

---

## Security Notes
- Never commit `.env`, `server/.env`, `client/.env`, API keys, JWT secrets, or MongoDB credentials.
- `GEMINI_API_KEY` is only accessed on the backend.
- Client share tokens are generated with `crypto.randomBytes(32)` and stored exclusively as SHA-256 hashes.
- Private project routes enforce JWT verification and `project.owner === req.user._id`.

---

## Testing Status & Honest Notes

### Verified Automatically
- `server/test/clearbrief.test.js` (**6/6 passing** via `npm test`):
  - Rule-based fallback separates confirmed, unclear, and missing requirements with source quotes for `"Build a modern website quickly for my business."`
  - Vague-word detector flags `"modern"` and `"quickly"` with explanations and suggested questions.
  - `analyzeRequirements` labels fallback explicitly (`analysisSource: "fallback"`), verifies verbatim quotes (`sourceVerified: true`), and prevents marking vague requests as ready to build.
  - Completeness checker score increases accurately and marks `isReadyToBuild: true` only when all critical dimensions are resolved and open high-priority questions are answered.
  - Zod schema validates good analysis payloads and rejects malformed responses.
  - Express REST API returns expected status codes on `/api/health` (200), `/api/analyze` (200 / 400 validation), `/api/projects` (401 auth guard), and unknown routes (404).
- Frontend Vite production build (`npm run build` in `client/`) compiles cleanly with zero errors.
- Live browser QA verified via Chromium on `http://localhost:5173` connected to `http://localhost:5000`:
  - Tested Landing Page (`/`), New Analysis (`/analyze`), Analysis Results (`/results`), Dashboard (`/dashboard`), and Auth (`/auth`).
  - Verified `"Build a modern website quickly for my business."` end-to-end: `Rule-based Fallback` banner and badge clearly shown, `Confirmed (1)`, `Unclear (3)`, `Missing (8)`, `Vague Words (2)` (`modern` & `quickly` highlighted inline), `Clarification Questions (8)`, `Project Brief` (`"To be confirmed"` placeholders), and `Completeness` SVG gauge (`18%` — `Incomplete — Clarify First` across all 8 dimensions).
  - Zero JavaScript console errors and zero failed network requests (`GET /api/analyze/status` -> `200`, `POST /api/analyze` -> `200`).
  - Fixed minor responsive CSS findings spotted in QA (desktop sidebar close icon hidden cleanly, hero horizontal padding preserved below `1024px`, sleek tab scrollbar, preview badge updated to `18% complete`).

- **Live MongoDB Atlas end-to-end smoke test (verified & cleaned up)**:
  - Connected successfully to `clearbrief` database on MongoDB Atlas (`GET /api/health` → `database.connected: true`).
  - Registered test account & received JWT → analysed `"Build a modern website quickly for my business."` (`18%` completeness) → saved project to MongoDB Atlas (`needs_clarification`) → generated SHA-256 hashed share link → loaded public client form (`8` questions, private owner notes hidden) → submitted 4 client answers → verified project updated to `client_responded` and completeness jumped **`18% → 59%`** → verified repeat access on single-use link returned `HTTP 409` → deleted test project, share link, and temp user cleanly.

### Requires Live Environment Variables to Complete End-to-End Verification
- **Live Gemini AI calls**: Configured using `@google/genai` + `gemini-3.5-flash`; requires replacing the placeholder `GEMINI_API_KEY` in `server/.env` (or Render).
- **Public deployed URL**: Ready to deploy via `render.yaml` and `client/vercel.json` once pushed to GitHub and connected to Render/Vercel.

---

## Documentation
- [Architecture & Security](docs/ARCHITECTURE.md)
- [Changes from Browser-Only Plan](docs/MIGRATION_NOTES.md)

Built with care by **Team Zoro** for ClearBrief.
