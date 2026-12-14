# Agentic Fitness Coach

FastAPI (`backend/`) ve Vite + React (`frontend/`) tabanlı monorepo başlangıç iskeleti (Faz 0).

## Klasör Yapısı

- `backend/` — Python 3.12 + FastAPI API servisi
- `frontend/` — Vite + React (JavaScript) istemci uygulaması

## Çalıştırma

### Backend

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload
```

API varsayılan olarak `http://localhost:8000` adresinde çalışır (`GET /api/health`).

### Frontend

```powershell
cd frontend
npm run dev
```

Arayüz varsayılan olarak `http://localhost:5173` adresinde çalışır.
