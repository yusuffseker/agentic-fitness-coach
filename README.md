# Agentic Fitness Coach

![React](https://img.shields.io/badge/React-19-20232A?style=flat&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Python_3.12-009688?style=flat&logo=fastapi&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_RLS-3ECF8E?style=flat&logo=supabase&logoColor=white)
![Gemini API](https://img.shields.io/badge/Gemini_API-google--genai-4285F4?style=flat&logo=googlegemini&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat)

**Agentic Fitness Coach** is a multi-user fitness Progressive Web App (PWA) that combines structured workout tracking, daily nutrition logging, and a 4-agent Gemini AI coaching architecture backed by PostgreSQL Row Level Security (RLS).

**Live Demo:** https://agentic-fitness-coach-red.vercel.app

> **Note:** The backend runs on Render's free tier, so the first request after an idle period may take ~30–50 seconds to wake up (cold start).

---

## Key Features

- **Authentication & Multi-User Isolation (RLS):** Email/password authentication via Supabase Auth with persistent sessions, FastAPI Bearer JWT verification (`auth.get_user`), and per-request user-scoped PostgREST clients (`client.postgrest.auth(token)`) without using a privileged service key.
- **Workout Templates & Session Logging:** Pre-seeded exercise library (48 standard gym movements) plus custom user exercises, reusable ordered workout templates, mobile-friendly active workout logger with automatic `localStorage` draft recovery, rollback protection when saving sets, and session history with volume metrics.
- **Nutrition Diary & Favorite Foods (Snapshot Pattern):** Date-navigable daily calorie and macro tracking against personal targets, meal grouping (`breakfast`, `lunch`, `dinner`, `snack`), and personal favorite foods with one-tap serving-scaled quick logging that snapshots macros into `food_logs` so future edits never alter historical entries.
- **Agentic AI Layer (`google-genai`):**
  - **Orchestrator:** Routes chat messages between natural-language food logging and coaching workflows using Pydantic Structured Outputs.
  - **Food Logger Agent (Human-in-the-Loop):** Parses natural-language meal descriptions into structured multi-item calorie and macro estimates with an editable confirmation card before writing to the database.
  - **Coach Agent (Read-Only Tool Calling):** Reads the user's profile, recent nutrition, recent workouts, and active weekly memory through 4 closure-bound RLS tools (capped at 4 tool rounds) with transparent tool-usage attribution.
  - **Weekly Markdown Memory Summarizer:** Compresses the past 7 days of training and nutrition data (along with prior memory context) into a concise weekly Markdown summary stored in `athlete_memories` for long-term coaching continuity.

---

## Agentic Architecture

```mermaid
flowchart TD
    UI["React PWA"] -->|"Bearer JWT"| API["FastAPI Backend (JWT Auth & RLS Client)"]

    API -->|"POST /api/ai/chat"| ORCH["Orchestrator Agent (Structured Intent Routing)"]
    API -->|"POST /api/ai/parse-food"| LOGGER["Logger Agent (Structured Output + Human-in-the-Loop)"]
    API -->|"POST /api/ai/memories/generate"| MEM["Memory Summarizer (Weekly Markdown Compression)"]

    ORCH -->|"intent: log_food"| LOGGER
    ORCH -->|"intent: coach"| COACH["Coach Agent (Read-Only Tool Calling, max 4 rounds)"]

    LOGGER -->|"Editable Confirmation Card"| UI
    LOGGER --> GEMINI["Gemini API (google-genai)"]
    COACH --> GEMINI
    MEM --> GEMINI

    COACH -->|"Profile / Nutrition / Workouts / Active Memory"| DB["Supabase (PostgreSQL + Auth + RLS)"]
    MEM -->|"Deactivate Old & Persist Active Memory"| DB
    UI -->|"Confirmed Writes (POST /api/nutrition/logs, /api/workouts)"| API
    API --> DB
```

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, `@supabase/supabase-js`, PWA Manifest |
| **Backend** | Python 3.12, FastAPI, Uvicorn, Pydantic v2, `supabase`, `python-dotenv` |
| **Database & Auth** | Supabase PostgreSQL (10 tables, triggers, least-privilege RLS & grants), Supabase Auth (JWT) |
| **AI Layer** | Google Gemini API via official `google-genai` SDK (Structured Outputs & Tool Calling) |
| **Deployment** | Render (FastAPI backend), Vercel (Vite SPA frontend), Supabase (PostgreSQL & Auth) |

---

## Database & Security Highlights

- **10 Normalized PostgreSQL Tables:** `profiles`, `exercises` (with a partial unique index on `lower(name) WHERE user_id IS NULL` for idempotent global seeding), `workout_templates`, `template_exercises`, `workout_sessions`, `workout_sets`, `food_logs`, `favorite_foods`, `athlete_memories`, and `chat_messages`.
- **Automatic Profile Provisioning:** An `AFTER INSERT` trigger on `auth.users` executes `public.handle_new_user()` (`SECURITY DEFINER`, `SET search_path = public`) to provision the user's `profiles` row automatically on signup.
- **Least-Privilege RLS & Grants:** Row Level Security is enabled on all 10 tables; table privileges are granted exclusively to `authenticated` (none to `anon`), and `profiles` restricts users to `SELECT, UPDATE` on `auth.uid() = id`.
- **Per-Request RLS Enforcement:** FastAPI validates every `Authorization: Bearer <token>` header against Supabase Auth, derives `user_id` strictly from the verified JWT, and instantiates a fresh user-scoped PostgREST client per request.

---

## Project Structure

```text
agentic-fitness-coach/
├── LICENSE
├── README.md
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py
│   │   ├── agents/
│   │   │   ├── coach_agent.py
│   │   │   ├── llm.py
│   │   │   ├── logger_agent.py
│   │   │   ├── memory_summarizer.py
│   │   │   ├── orchestrator.py
│   │   │   └── tools.py
│   │   ├── core/
│   │   │   ├── auth.py
│   │   │   └── config.py
│   │   ├── routers/
│   │   │   ├── ai.py
│   │   │   ├── exercises.py
│   │   │   ├── nutrition.py
│   │   │   ├── profile.py
│   │   │   ├── templates.py
│   │   │   └── workouts.py
│   │   └── schemas/
│   │       ├── ai.py
│   │       ├── nutrition.py
│   │       ├── profile.py
│   │       └── workout.py
│   └── supabase/
│       ├── schema.sql
│       └── seed.sql
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vercel.json
    ├── vite.config.js
    ├── public/
    │   ├── icon.svg
    │   └── manifest.webmanifest
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css
        ├── components/
        └── lib/
```

---

## Local Development Setup

### 1. Supabase Database Setup
Create a Supabase project, open the **SQL Editor**, and run the SQL files in order:
1. `backend/supabase/schema.sql` — creates all 10 tables, indexes, triggers, RLS policies, and `authenticated` table grants.
2. `backend/supabase/seed.sql` — seeds 48 standard global gym exercises (idempotent via `ON CONFLICT DO NOTHING`).

### 2. Backend (Python 3.12 + FastAPI)
```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:
- **Windows (PowerShell):** `.\.venv\Scripts\Activate.ps1`
- **macOS / Linux:** `source .venv/bin/activate`

Install dependencies, configure `.env` from `backend/.env.example`, and start the server:
```bash
pip install -r requirements.txt
cp .env.example .env
# Set SUPABASE_URL, SUPABASE_ANON_KEY, GEMINI_API_KEY (and optional GEMINI_MODEL)
uvicorn app.main:app --reload
```
The API runs at `http://localhost:8000` (`GET /api/health`).

### 3. Frontend (React + Vite)
```bash
cd frontend
npm install
cp .env.example .env
# Set VITE_API_URL=http://localhost:8000, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
npm run dev
```
The app runs at `http://localhost:5173`.

---

## Deployment

- **Backend (Render):**
  - **Root Directory:** `backend`
  - **Build Command:** `pip install -r requirements.txt`
  - **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
  - **Environment Variables:** `ALLOWED_ORIGINS` (comma-separated, e.g. `http://localhost:5173,https://agentic-fitness-coach-red.vercel.app`), `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`.
- **Frontend (Vercel):**
  - **Root Directory:** `frontend`
  - **Build Command:** `npm run build`
  - **Output Directory:** `dist`
  - **SPA Routing:** Configured via `frontend/vercel.json` (`/(.*)` → `/index.html`).
  - **Environment Variables:** `VITE_API_URL` (Render service URL), `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
- **Database & Auth (Supabase):**
  - Add the Vercel production URL under **Authentication → URL Configuration** (Site URL / Redirect URLs).

---

## License

This project is licensed under the [MIT License](./LICENSE).
