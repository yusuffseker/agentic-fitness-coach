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
- **Phase 1.1:** Supabase PostgreSQL schema (`schema.sql`), RLS policies, table grants, `handle_new_user()` trigger, and idempotent exercise seed (`seed.sql`) created.
- **Phase 1.2:** Supabase Auth (email/password) in Dark Mode Tailwind UI, `apiFetch` Bearer token helper, and FastAPI JWT verification (`GET /api/me` with per-request RLS client) implemented.
- **Phase 2:** Core fitness tracking completed — mobile Dark Mode PWA shell, editable profile (`PUT /api/me`), exercises library & workout templates, workout sessions/sets with `localStorage` draft & rollback safety, nutrition daily log & favorite foods quick-logging, and live Summary dashboard.
- **Phase 3.1:** Gemini API (`google-genai`) infrastructure and natural-language Food Logger Agent (`POST /api/ai/parse-food` structured output + Human-in-the-Loop editable confirmation card and `AI` source badge) implemented.
- **Phase 3.2:** AI Coach chat tab (5-tab BottomNav), Orchestrator (`log_food` vs `coach`), Coach Agent with 4 read-only per-request RLS tools (max 4 tool rounds), `chat_messages` persistence (`GET/POST/DELETE /api/ai/chat*`), and in-chat food confirmation card implemented.

## Next Up
- **Phase 3.3:** Weekly Markdown Memory Summarizer (`athlete_memories`).
