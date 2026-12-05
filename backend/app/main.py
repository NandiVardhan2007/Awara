"""FastAPI application entrypoint."""

from __future__ import annotations

import copy
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .ai_agent import AIAgent
from .catalog import CATALOG_DIR
from .config import get_settings
from .db import Database
from .key_rotator import KeyRotatorRegistry
from .knowledge_base import DEFAULT_BUSINESS_PROFILES
from .memory_rag import RAGCAGMAG
from .routers import admin, webhook
from .voice_pipeline import VoicePipeline
from .waha_client import WahaClient


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    db = Database(settings.database_path)

    initial_keys = {p: settings.keys_for(p) for p in KeyRotatorRegistry.PROVIDERS}
    extra_keys = db.get_kv("extra_keys", {})
    for prov, keys in extra_keys.items():
        initial_keys.setdefault(prov, []).extend(keys)

    registry = KeyRotatorRegistry(initial_keys)
    saved_key_stats = db.get_kv("key_pool_stats", {})
    registry.load_saved_stats(saved_key_stats)
    profiles = copy.deepcopy(DEFAULT_BUSINESS_PROFILES)
    saved_profiles = db.get_kv("business_profiles")
    if isinstance(saved_profiles, dict):
        profiles.update(saved_profiles)

    active_biz = db.get_kv("active_business_id") or settings.active_business_id

    app.state.settings = settings
    app.state.db = db
    app.state.registry = registry
    app.state.memory_rag = RAGCAGMAG(db)
    app.state.waha = WahaClient(settings.waha_base_url, settings.waha_api_key, settings.waha_session)
    app.state.voice = VoicePipeline(registry)
    app.state.agent = AIAgent(registry)
    app.state.business_profiles = profiles
    app.state.active_business_id = active_biz
    app.state.get_active_profile = lambda: app.state.business_profiles.get(
        app.state.active_business_id, next(iter(app.state.business_profiles.values()))
    )
    try:
        yield
    finally:
        db.set_kv("key_pool_stats", registry.export_stats())
        proc = getattr(app.state, "mobile_tunnel_proc", None)
        if proc is not None and proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=3)
            except Exception:
                proc.kill()


app = FastAPI(
    title="Awara — Interior Design WhatsApp & Voice AI Agent",
    version="1.0.0",
    lifespan=lifespan,
)

settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$|^https://.*\.(ngrok-free\.app|ngrok\.io|trycloudflare\.com|lhr\.life)$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(webhook.router)
app.include_router(admin.router)
app.mount("/catalog", StaticFiles(directory=str(CATALOG_DIR)), name="catalog")


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}
