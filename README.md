# Agentic Fitness Coach

Multi-user fitness PWA combining workout tracking, nutrition logging, and Agentic AI coaching in a single dark-mode interface.

## Repository Structure

- `backend/` — Python 3.12 + FastAPI service
  - `backend/supabase/` — PostgreSQL schema (`schema.sql`) and exercise seed data (`seed.sql`)
- `frontend/` — React + Vite client (JavaScript/JSX only)

## Local Development

### Backend

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload
```

Runs at `http://localhost:8000` (`GET /api/health`).

### Frontend

```powershell
cd frontend
npm run dev
```

Runs at `http://localhost:5173`.

### Database Setup (Supabase)

Run the SQL scripts in the Supabase SQL Editor in order:
1. `backend/supabase/schema.sql`
2. `backend/supabase/seed.sql`
