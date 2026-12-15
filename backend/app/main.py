from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.routers.ai import router as ai_router
from app.routers.exercises import router as exercises_router
from app.routers.nutrition import router as nutrition_router
from app.routers.profile import router as profile_router
from app.routers.templates import router as templates_router
from app.routers.workouts import router as workouts_router

app = FastAPI(title="Agentic Fitness Coach API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(profile_router)
app.include_router(exercises_router)
app.include_router(templates_router)
app.include_router(workouts_router)
app.include_router(nutrition_router)
app.include_router(ai_router)


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "service": "agentic-fitness-coach-api",
    }
