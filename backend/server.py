from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import logging
from fastapi import FastAPI
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient

from auth import make_router as make_auth_router
from exam_routes import make_router as make_exam_router

# MongoDB
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(title="ProctorLens")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Health
@app.get("/api/")
async def root():
    return {"service": "ProctorLens", "status": "ok"}


@app.get("/health")
async def health():
    return {"status": "healthy"}


# Auth router
auth_router, get_current_user = make_auth_router(db)
app.include_router(auth_router)

# Exam router
exam_router = make_exam_router(db, get_current_user)
app.include_router(exam_router)


@app.on_event("startup")
async def on_startup():
    await db.users.create_index("email", unique=True)
    await db.exams.create_index("code", unique=True)
    await db.sessions.create_index([("exam_id", 1), ("student_id", 1)])
    await db.events.create_index([("session_id", 1), ("ts", -1)])


@app.on_event("shutdown")
async def on_shutdown():
    client.close()


logging.basicConfig(level=logging.INFO,
                    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)
