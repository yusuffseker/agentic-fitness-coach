## Project Goal
- `agentic-fitness-coach` — Antrenman, beslenme ve Agentic AI koçluk/özetleme akışlarını tek arayüzde birleştiren çok kullanıcılı PWA.

## Locked Architecture & Rules
- **Monorepo:** `frontend/` (React + Vite, sadece JavaScript/JSX, TypeScript YOK, Dark Mode odaklı PWA) ve `backend/` (Python 3.12 + FastAPI).
- **Veritabanı & Auth:** Supabase (PostgreSQL + Auth + RLS).
- **AI Katmanı:** Backend'de Gemini API (Orchestrator, Logger/Tool Calling, Coach, Weekly Markdown Memory Summarizer).
- **Beslenme MVP:** AI destekli doğal dil + onaylı kayıt ve kişisel favori yemekler.
- **Git:** İngilizce Conventional Commits (`chore:`, `feat:`, `fix:`, `docs:`).

## Completed
- **Faz 0:** Monorepo iskeleti kuruldu, FastAPI (`GET /api/health` + CORS) ve React Vite yerelde doğrulandı.

## Next Up
- **Faz 1:** Supabase kurulumu, veritabanı şeması tasarımı, Auth ve RLS veri izolasyonu.
