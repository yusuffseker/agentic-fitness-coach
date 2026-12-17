## Project Goal
- `agentic-fitness-coach` — Multi-user PWA uniting workout tracking, nutrition logging, and Agentic AI coaching/summarization in a single dark-mode interface.

## Locked Architecture & Rules
- **Language Standard:** Technical docs, code, DB schema, and commits are strictly English; end-user application UI is Turkish.
- **Monorepo:** `frontend/` (React + Vite, JavaScript/JSX only, no TypeScript, Dark Mode PWA) and `backend/` (Python 3.12 + FastAPI).
- **Database & Auth:** Supabase (PostgreSQL + Auth + RLS).
- **AI Layer:** Backend Gemini API (Orchestrator, Logger/Tool Calling, Coach, Weekly Markdown Memory Summarizer).
- **Nutrition MVP:** AI-assisted natural language logging (with user confirmation) + personal favorite foods.
- **Git:** English Conventional Commits (`chore:`, `feat:`, `fix:`, `docs:`).

## Completed
- **Phase 0:** Monorepo skeleton initialized; FastAPI (`GET /api/health` + CORS) and React Vite verified locally.
- **Phase 1:** Supabase PostgreSQL schema (`schema.sql`), RLS policies, table grants, `handle_new_user()` trigger, exercise seed (`seed.sql`), Dark Mode Supabase Auth UI, and FastAPI JWT verification (`GET /api/me`).
- **Phase 2:** Core fitness tracking — mobile Dark Mode PWA shell, editable profile (`PUT /api/me`), exercises library & workout templates, workout sessions/sets with `localStorage` draft & rollback safety, nutrition daily log & favorite foods quick-logging, and live Summary dashboard.
- **Phase 3 (MVP Complete):** Full Agentic AI layer with all 4 agents operational on `google-genai` — Food Logger Agent (`POST /api/ai/parse-food` + Human-in-the-Loop confirmation), Orchestrator (`log_food` vs `coach`), Coach Agent with 4 read-only RLS tools & `chat_messages` persistence, and Weekly Markdown Memory Summarizer (`athlete_memories` + `Koç → Hafıza` UI with safe Markdown rendering).
- **Production Release (Beta / V1.0):** Live deployment completed on Render (`backend`), Vercel (`frontend`), and Supabase (PostgreSQL + Auth + RLS); portfolio README, MIT `LICENSE`, and `.gitignore` hygiene finalized.

## Deployment
- **Live URL:** https://agentic-fitness-coach-red.vercel.app
- **Backend:** Render — root directory `backend`, build `pip install -r requirements.txt`, start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
- **Frontend:** Vercel — root directory `frontend`, build `npm run build`, output `dist`, SPA rewrites via `frontend/vercel.json`, PWA manifest at `frontend/public/manifest.webmanifest`.
- **Database & Auth:** Supabase (PostgreSQL + Auth + RLS).

## Next Up
- **Post-V1.0 (Backlog):** User feedback iteration, UI/UX polish, offline service worker caching, and analytics/progress charts.
