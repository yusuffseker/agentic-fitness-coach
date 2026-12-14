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
- **Phase 1.1:** Supabase PostgreSQL schema (`schema.sql`), RLS policies, `handle_new_user()` trigger, and idempotent exercise seed (`seed.sql`) created.
- **Phase 1.2:** Supabase Auth (email/password) in Dark Mode Tailwind UI, `apiFetch` Bearer token helper, and FastAPI JWT verification (`GET /api/me` with per-request RLS client) implemented.

## Next Up
- **Phase 2:** Core workout and nutrition tracking.
