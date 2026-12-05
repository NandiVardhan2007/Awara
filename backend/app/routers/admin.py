"""Admin Panel REST APIs: WAHA session/QR, live chats & takeover, leads CRM, knowledge base, key pool, test sandbox."""

from __future__ import annotations

import asyncio
import base64
import hmac
import json
import os
import re
import secrets
import shutil
import socket
import subprocess
from pathlib import Path
from typing import Any

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, Response, UploadFile
from pydantic import BaseModel

from ..ai_agent import detect_text_language, extract_lead_signals
from ..catalog import list_catalog_files, match_catalog_item
from ..guardrails import MAX_IMAGE_BYTES, is_safe_media_metadata, sanitize_output, validate_magic_bytes
from ..quote_pdf import generate_quote_pdf
from ..sheets_sync import push_to_google_sheets, rows_to_csv
from ..vision_redesign import analyze_room_with_gemini

_tunnel_lock = asyncio.Lock()


def _get_or_create_pairing_token(app_state: Any) -> str:
    configured = (getattr(app_state.settings, "admin_api_token", "") or "").strip()
    if configured:
        return configured
    saved = app_state.db.get_kv("mobile_pairing_token")
    if isinstance(saved, str) and saved.strip():
        return saved.strip()
    token = secrets.token_urlsafe(24)
    app_state.db.set_kv("mobile_pairing_token", token)
    return token


def _is_local_request(request: Request) -> bool:
    host = (request.headers.get("host") or "").split(":")[0].lower()
    forwarded = request.headers.get("x-forwarded-for") or request.headers.get("x-forwarded-host")
    if forwarded:
        return False
    return host in ("localhost", "127.0.0.1", "::1", "testserver")


async def _require_admin_auth(request: Request) -> None:
    app_state = request.app.state
    configured = (getattr(app_state.settings, "admin_api_token", "") or "").strip()
    if not configured and _is_local_request(request):
        return
    expected = _get_or_create_pairing_token(app_state)
    auth_header = request.headers.get("authorization") or ""
    bearer = auth_header[7:].strip() if auth_header.lower().startswith("bearer ") else ""
    provided = bearer or (request.headers.get("x-admin-token") or "").strip()
    if not provided or not hmac.compare_digest(provided, expected):
        raise HTTPException(status_code=401, detail="Unauthorized: missing or invalid admin token")


router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(_require_admin_auth)])


class TakeoverBody(BaseModel):
    ai_enabled: bool


class ManualSendBody(BaseModel):
    text: str


class KeyBody(BaseModel):
    provider: str
    api_key: str


class ActiveBusinessBody(BaseModel):
    business_id: str


class LeadUpdateBody(BaseModel):
    status: str | None = None
    notes: str | None = None
    site_visit_date: str | None = None


class TestChatBody(BaseModel):
    message: str
    language: str | None = None
    with_voice: bool = False


@router.get("/overview")
async def get_overview(request: Request) -> dict[str, Any]:
    app_state = request.app.state
    db = app_state.db
    chats = db.list_chats()
    leads = db.list_leads()
    waha_status = "offline"
    waha_me = None
    try:
        sessions = await app_state.waha.get_sessions()
        if sessions:
            waha_status = sessions[0].get("status", "unknown")
            waha_me = sessions[0].get("me")
        else:
            waha_status = "no_session"
    except Exception:
        waha_status = "unreachable"

    appointments = db.list_appointments()
    whitelist_entries = db.list_whitelist()
    return {
        "active_business": app_state.get_active_profile(),
        "waha_status": waha_status,
        "waha_me": waha_me,
        "total_chats": len(chats),
        "total_leads": len(leads),
        "qualified_leads": sum(1 for l in leads if l.get("status") in ("qualified", "visit_booked", "quoted", "won")),
        "upcoming_appointments": sum(1 for a in appointments if a.get("status") in ("pending", "confirmed")),
        "whitelist_enabled": db.is_whitelist_enabled(),
        "whitelist_count": len(whitelist_entries),
        "keys": app_state.registry.all_status(),
        "memory_stats": app_state.memory_rag.stats(),
    }


@router.post("/waha/start")
async def start_waha_session(request: Request) -> dict[str, Any]:
    try:
        res = await request.app.state.waha.start_session()
        return {"status": "started", "session": res}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"WAHA unreachable: {exc}")


@router.get("/waha/qr")
async def get_waha_qr(request: Request) -> dict[str, Any]:
    try:
        qr = await request.app.state.waha.get_qr_base64()
        return {"qr": qr}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"WAHA QR error: {exc}")


@router.get("/chats")
async def list_chats(request: Request) -> list[dict[str, Any]]:
    return request.app.state.db.list_chats()


@router.get("/chats/{chat_id}/messages")
async def get_chat_messages(chat_id: str, request: Request) -> list[dict[str, Any]]:
    return request.app.state.db.get_messages(chat_id, limit=100)


@router.post("/chats/{chat_id}/takeover")
async def toggle_takeover(chat_id: str, body: TakeoverBody, request: Request) -> dict[str, Any]:
    request.app.state.db.set_ai_enabled(chat_id, body.ai_enabled)
    return {"chat_id": chat_id, "ai_enabled": body.ai_enabled}


@router.post("/chats/{chat_id}/send")
async def send_manual_message(chat_id: str, body: ManualSendBody, request: Request) -> dict[str, Any]:
    app_state = request.app.state
    await app_state.waha.send_text(chat_id, body.text)
    app_state.db.add_message(
        chat_id=chat_id,
        direction="outbound",
        msg_type="text",
        text_content=body.text,
        provider_info="human:admin",
    )
    return {"status": "sent"}


@router.get("/leads")
async def list_leads(request: Request) -> list[dict[str, Any]]:
    return request.app.state.db.list_leads()


@router.patch("/leads/{chat_id}")
async def update_lead(chat_id: str, body: LeadUpdateBody, request: Request) -> dict[str, Any]:
    request.app.state.db.upsert_lead(chat_id=chat_id, **body.model_dump(exclude_none=True))
    return {"status": "updated"}


@router.get("/businesses")
async def list_businesses(request: Request) -> dict[str, Any]:
    app_state = request.app.state
    return {
        "active_id": app_state.active_business_id,
        "profiles": list(app_state.business_profiles.values()),
    }


@router.post("/businesses/active")
async def set_active_business(body: ActiveBusinessBody, request: Request) -> dict[str, Any]:
    app_state = request.app.state
    if body.business_id not in app_state.business_profiles:
        raise HTTPException(status_code=404, detail="Business profile not found")
    app_state.active_business_id = body.business_id
    app_state.db.set_kv("active_business_id", body.business_id)
    return {"active_id": body.business_id}


@router.put("/businesses/{biz_id}")
async def update_business(biz_id: str, payload: dict[str, Any], request: Request) -> dict[str, Any]:
    app_state = request.app.state
    if biz_id not in app_state.business_profiles:
        raise HTTPException(status_code=404, detail="Business profile not found")
    allowed = {
        "name", "owner", "city", "address", "phone", "email", "website",
        "services", "hours", "persona_prompt", "greeting", "tone",
        "languages", "pricing_notes", "tagline", "specialties",
    }
    sanitized = {k: v for k, v in payload.items() if k in allowed}
    if not sanitized:
        raise HTTPException(status_code=400, detail="No valid business profile fields provided")
    app_state.business_profiles[biz_id].update(sanitized)
    app_state.db.set_kv("business_profiles", app_state.business_profiles)
    app_state.memory_rag.clear_cag(biz_id)
    return app_state.business_profiles[biz_id]


@router.get("/keys")
async def list_keys(request: Request) -> list[dict[str, Any]]:
    return request.app.state.registry.all_status()


@router.post("/keys")
async def add_key(body: KeyBody, request: Request) -> dict[str, Any]:
    pool = request.app.state.registry.get_pool(body.provider)
    pool.add_key(body.api_key)
    persisted = request.app.state.db.get_kv("extra_keys", {})
    persisted.setdefault(body.provider, [])
    if body.api_key.strip() not in persisted[body.provider]:
        persisted[body.provider].append(body.api_key.strip())
    request.app.state.db.set_kv("extra_keys", persisted)
    return pool.status()


@router.delete("/keys")
async def delete_key(body: KeyBody, request: Request) -> dict[str, Any]:
    pool = request.app.state.registry.get_pool(body.provider)
    removed = pool.remove_key(body.api_key)
    persisted = request.app.state.db.get_kv("extra_keys", {})
    if isinstance(persisted, dict) and body.provider in persisted:
        target = body.api_key.strip()
        persisted[body.provider] = [k for k in persisted[body.provider] if k != target]
        request.app.state.db.set_kv("extra_keys", persisted)
    return {"removed": removed, "status": pool.status()}


@router.post("/test-chat")
async def test_chat(body: TestChatBody, request: Request) -> dict[str, Any]:
    """Sandbox endpoint to test AI + Voice synthesis directly from Admin Panel."""
    app_state = request.app.state
    lang = body.language or detect_text_language(body.message)
    profile = app_state.get_active_profile()
    reply_text, llm_prov = await app_state.agent.generate_reply(
        profile,
        [],
        body.message,
        lang,
        is_voice=body.with_voice,
        chat_id="sandbox",
        memory_rag=app_state.memory_rag,
    )
    signals = extract_lead_signals(body.message)
    app_state.memory_rag.record_mag_from_signals("sandbox", lang, signals)

    audio_b64 = None
    tts_prov = None
    if body.with_voice:
        ogg_bytes, tts_prov = await app_state.voice.synthesize_voice(reply_text, lang)
        audio_b64 = base64.b64encode(ogg_bytes).decode("ascii")

    return {
        "language": lang,
        "reply": reply_text,
        "llm_provider": llm_prov,
        "tts_provider": tts_prov,
        "audio_ogg_base64": audio_b64,
        "extracted_signals": signals,
    }


class RagDocBody(BaseModel):
    business_id: str
    title: str
    category: str = "catalog"
    content: str


class MagFactBody(BaseModel):
    chat_id: str
    fact_key: str
    fact_value: str


@router.get("/memory/stats")
async def get_memory_stats(request: Request) -> dict[str, Any]:
    return request.app.state.memory_rag.stats()


@router.get("/memory/rag")
async def list_rag_docs(request: Request, business_id: str | None = None) -> list[dict[str, Any]]:
    return request.app.state.memory_rag.list_documents(business_id)


@router.post("/memory/rag")
async def add_rag_doc(body: RagDocBody, request: Request) -> dict[str, Any]:
    doc = request.app.state.memory_rag.add_document(body.business_id, body.title, body.category, body.content)
    request.app.state.memory_rag.clear_cag(body.business_id)
    return doc


@router.delete("/memory/rag/{doc_id}")
async def delete_rag_doc(doc_id: int, request: Request) -> dict[str, Any]:
    deleted = request.app.state.memory_rag.delete_document(doc_id)
    if deleted:
        request.app.state.memory_rag.clear_cag()
    return {"deleted": deleted}


@router.get("/memory/cag")
async def list_cag_entries(request: Request) -> list[dict[str, Any]]:
    return request.app.state.memory_rag.list_cag()


@router.delete("/memory/cag/{cache_id}")
async def delete_cag_entry(cache_id: int, request: Request) -> dict[str, Any]:
    return {"deleted": request.app.state.memory_rag.delete_cag(cache_id)}


@router.get("/memory/mag")
async def list_mag_facts(request: Request, chat_id: str | None = None) -> list[dict[str, Any]]:
    if chat_id:
        return request.app.state.memory_rag.get_mag_memories(chat_id)
    return request.app.state.memory_rag.list_all_mag()


@router.post("/memory/mag")
async def upsert_mag_fact(body: MagFactBody, request: Request) -> dict[str, Any]:
    request.app.state.memory_rag.upsert_mag_fact(body.chat_id, body.fact_key, body.fact_value, source="manual")
    return {"status": "saved"}


@router.delete("/memory/mag/{mem_id}")
async def delete_mag_fact(mem_id: int, request: Request) -> dict[str, Any]:
    return {"deleted": request.app.state.memory_rag.delete_mag_fact(mem_id)}


@router.get("/catalog")
async def get_catalog() -> list[dict[str, Any]]:
    return list_catalog_files()


class AppointmentCreateBody(BaseModel):
    customer_name: str
    phone: str
    visit_type: str = "site_visit"
    location: str = ""
    service_needed: str = ""
    scheduled_date: str = ""
    scheduled_time: str = ""
    notes: str = ""


class AppointmentPatchBody(BaseModel):
    status: str | None = None
    scheduled_date: str | None = None
    scheduled_time: str | None = None
    notes: str | None = None


@router.get("/appointments")
async def list_appointments(request: Request) -> list[dict[str, Any]]:
    return request.app.state.db.list_appointments()


@router.post("/appointments")
async def create_appointment(body: AppointmentCreateBody, request: Request) -> dict[str, Any]:
    app_state = request.app.state
    appt_id = app_state.db.create_or_update_appointment_from_chat(
        chat_id="",
        business_id=app_state.active_business_id,
        **body.model_dump(),
    )
    return {"id": appt_id, "status": "created"}


@router.patch("/appointments/{appt_id}")
async def update_appointment(appt_id: int, body: AppointmentPatchBody, request: Request) -> dict[str, Any]:
    updated = request.app.state.db.update_appointment(appt_id, **body.model_dump(exclude_none=True))
    return {"updated": updated}


@router.delete("/appointments/{appt_id}")
async def delete_appointment(appt_id: int, request: Request) -> dict[str, Any]:
    return {"deleted": request.app.state.db.delete_appointment(appt_id)}


class LessonBody(BaseModel):
    business_id: str
    rule_text: str


@router.get("/memory/lessons")
async def list_lessons(request: Request, business_id: str | None = None) -> list[dict[str, Any]]:
    return request.app.state.memory_rag.list_lessons(business_id)


@router.post("/memory/lessons")
async def add_lesson(body: LessonBody, request: Request) -> dict[str, Any]:
    lesson = request.app.state.memory_rag.add_lesson(body.business_id, body.rule_text, source="manual")
    request.app.state.memory_rag.clear_cag(body.business_id)
    return lesson


@router.delete("/memory/lessons/{rule_id}")
async def delete_lesson(rule_id: int, request: Request) -> dict[str, Any]:
    deleted = request.app.state.memory_rag.delete_lesson(rule_id)
    if deleted:
        request.app.state.memory_rag.clear_cag()
    return {"deleted": deleted}


class SheetsConfigBody(BaseModel):
    webhook_url: str


@router.get("/sheets/config")
async def get_sheets_config(request: Request) -> dict[str, Any]:
    saved = request.app.state.db.get_kv("google_sheets_webhook_url") or request.app.state.settings.google_sheets_webhook_url
    return {"webhook_url": saved or ""}


@router.post("/sheets/config")
async def set_sheets_config(body: SheetsConfigBody, request: Request) -> dict[str, Any]:
    request.app.state.db.set_kv("google_sheets_webhook_url", body.webhook_url.strip())
    return {"webhook_url": body.webhook_url.strip()}


@router.post("/sheets/sync")
async def sync_sheets(request: Request) -> dict[str, Any]:
    db = request.app.state.db
    url = db.get_kv("google_sheets_webhook_url") or request.app.state.settings.google_sheets_webhook_url
    try:
        return await push_to_google_sheets(url, db.list_leads(), db.list_appointments())
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.get("/export/leads.csv")
async def export_leads_csv(request: Request) -> Response:
    cols = ["id", "name", "phone", "language", "property_type", "service_needed", "location", "budget_range", "status", "updated_at"]
    csv_text = rows_to_csv(request.app.state.db.list_leads(), cols)
    return Response(content=csv_text, media_type="text/csv", headers={"Content-Disposition": "attachment; filename=leads.csv"})


@router.get("/security")
async def list_security_events(request: Request) -> list[dict[str, Any]]:
    return request.app.state.db.list_security_events(limit=30)


class WhitelistToggleBody(BaseModel):
    enabled: bool


class WhitelistAddBody(BaseModel):
    phone: str
    label: str = ""


@router.get("/whitelist")
async def get_whitelist(request: Request) -> dict[str, Any]:
    db = request.app.state.db
    return {
        "enabled": db.is_whitelist_enabled(),
        "numbers": db.list_whitelist(),
    }


@router.post("/whitelist/toggle")
async def toggle_whitelist(body: WhitelistToggleBody, request: Request) -> dict[str, Any]:
    request.app.state.db.set_whitelist_enabled(body.enabled)
    return {"enabled": body.enabled}


@router.post("/whitelist")
async def add_whitelist_number(body: WhitelistAddBody, request: Request) -> dict[str, Any]:
    try:
        return request.app.state.db.add_whitelist_number(body.phone, body.label)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.delete("/whitelist/{entry_id}")
async def remove_whitelist_number(entry_id: int, request: Request) -> dict[str, Any]:
    return {"deleted": request.app.state.db.remove_whitelist_number(entry_id)}


@router.post("/history/clear")
async def clear_all_history(request: Request) -> dict[str, Any]:
    deleted = request.app.state.db.clear_history()
    return {"status": "cleared", "deleted": deleted}


@router.get("/appointments/slots")
async def get_appointment_slots(request: Request, date: str = "Today") -> dict[str, Any]:
    return request.app.state.db.get_available_slots(date)


class QuoteSendBody(BaseModel):
    chat_id: str = ""
    customer_name: str = ""
    phone: str = ""
    service: str
    area_sqft: float
    rate_per_sqft: float
    notes: str = ""


@router.post("/quotes/send")
async def send_quote_pdf(body: QuoteSendBody, request: Request) -> dict[str, Any]:
    app_state = request.app.state
    profile = app_state.get_active_profile()
    pdf_bytes = generate_quote_pdf(
        business_name=profile.get("name", "Demo Design Studio"),
        business_address=profile.get("address", "123 Main Street, Downtown"),
        business_phone=profile.get("phone", ""),
        customer_name=body.customer_name,
        customer_phone=body.phone,
        service=body.service,
        area_sqft=body.area_sqft,
        rate_per_sqft=body.rate_per_sqft,
        notes=body.notes,
    )
    total = round(body.area_sqft * body.rate_per_sqft, 2)
    sent_whatsapp = False
    if body.chat_id:
        resolved_phone = await app_state.waha.resolve_lid_to_phone(body.chat_id) if body.chat_id.endswith("@lid") else None
        if not (app_state.db.is_number_whitelisted(body.chat_id) or (resolved_phone and app_state.db.is_number_whitelisted(resolved_phone))):
            raise HTTPException(status_code=403, detail="Target number is not in the Whitelist Gate")
        caption = f"Estimate for {body.service} ({body.area_sqft:g} sq.ft): Rs {total:,.0f}"
        await app_state.waha.send_file(
            body.chat_id,
            pdf_bytes,
            caption=caption,
            filename="Showroom-Estimate.pdf",
        )
        app_state.db.upsert_lead(chat_id=body.chat_id, status="quoted")
        app_state.db.add_message(
            chat_id=body.chat_id,
            direction="outbound",
            msg_type="document",
            text_content=f"[PDF Quote Sent] {caption}",
            provider_info="QUOTE:PDF",
        )
        sent_whatsapp = True
    return {
        "status": "sent" if sent_whatsapp else "generated",
        "total": total,
        "pdf_base64": base64.b64encode(pdf_bytes).decode("ascii"),
    }


@router.post("/leads/{chat_id}/followup")
async def send_lead_followup(chat_id: str, request: Request) -> dict[str, Any]:
    app_state = request.app.state
    db = app_state.db
    resolved_phone = await app_state.waha.resolve_lid_to_phone(chat_id) if chat_id.endswith("@lid") else None
    if not (db.is_number_whitelisted(chat_id) or (resolved_phone and db.is_number_whitelisted(resolved_phone))):
        raise HTTPException(status_code=403, detail="Lead number is not in the Whitelist Gate")
    leads = [l for l in db.list_leads() if l.get("chat_id") == chat_id]
    lead = leads[0] if leads else {}
    lang = lead.get("language") or "en"
    profile = app_state.get_active_profile()
    history = db.get_messages(chat_id, limit=6)
    prompt = (
        f"Write a short, warm, helpful follow-up WhatsApp message to {lead.get('name') or 'the customer'} "
        f"about their interest in {lead.get('service_needed') or 'interior design'} "
        f"({lead.get('location') or 'local area'}). Offer a free doorstep measurement or showroom visit."
    )
    reply_text, prov = await app_state.agent.generate_reply(
        profile,
        history,
        prompt,
        lang,
        is_voice=False,
        chat_id=chat_id,
        memory_rag=app_state.memory_rag,
    )
    reply_text = sanitize_output(reply_text)
    await app_state.waha.send_text(chat_id, reply_text)
    db.add_message(
        chat_id=chat_id,
        direction="outbound",
        msg_type="text",
        text_content=reply_text,
        language=lang,
        provider_info=f"FOLLOWUP:{prov}",
    )
    return {"status": "sent", "reply": reply_text, "provider": prov}


def _find_ngrok_binary() -> str | None:
    """Locate ngrok on PATH or common Windows install locations."""
    found = shutil.which("ngrok")
    if found:
        return found
    if os.name == "nt":
        candidates = [
            Path(os.environ.get("LOCALAPPDATA", "")) / "Microsoft" / "WinGet" / "Links" / "ngrok.exe",
            Path(os.environ.get("LOCALAPPDATA", "")) / "ngrok" / "ngrok.exe",
            Path(r"C:\ngrok\ngrok.exe"),
            Path(r"C:\Program Files\ngrok\ngrok.exe"),
            Path(r"C:\ProgramData\chocolatey\bin\ngrok.exe"),
        ]
        for candidate in candidates:
            if candidate.is_file():
                return str(candidate)
    return None


async def _find_existing_ngrok_url() -> str | None:
    try:
        async with httpx.AsyncClient(timeout=2.0) as client:
            resp = await client.get("http://127.0.0.1:4040/api/tunnels")
            if resp.status_code == 200:
                for t in resp.json().get("tunnels", []):
                    pub = str(t.get("public_url") or "")
                    if pub.startswith("https://"):
                        return pub
    except Exception:
        pass
    return None


@router.get("/mobile/status")
async def get_mobile_tunnel_status(request: Request) -> dict[str, Any]:
    url = getattr(request.app.state, "mobile_tunnel_url", None) or await _find_existing_ngrok_url()
    token = _get_or_create_pairing_token(request.app.state)
    return {
        "url": url,
        "qr_payload": json.dumps({"backend_url": url, "token": token}) if url else None,
    }


@router.post("/mobile/connect")
async def connect_mobile_tunnel(request: Request) -> dict[str, Any]:
    """Start ngrok (or cloudflared fallback) to expose the backend and return a QR pairing payload."""
    async with _tunnel_lock:
        return await _connect_mobile_tunnel_locked(request.app.state)


async def _connect_mobile_tunnel_locked(app_state: Any) -> dict[str, Any]:
    port = int(getattr(app_state.settings, "backend_port", 8000) or 8000)
    token = _get_or_create_pairing_token(app_state)

    def _resp(url: str, provider: str) -> dict[str, Any]:
        return {
            "url": url,
            "provider": provider,
            "qr_payload": json.dumps({"backend_url": url, "token": token}),
        }

    # 1. Reuse existing ngrok tunnel if already running
    existing = await _find_existing_ngrok_url()
    if existing:
        app_state.mobile_tunnel_url = existing
        return _resp(existing, "ngrok")

    # 2. Reuse active tunnel started by this server
    cached_url = getattr(app_state, "mobile_tunnel_url", None)
    cached_proc = getattr(app_state, "mobile_tunnel_proc", None)
    if cached_url and "api.trycloudflare.com" not in cached_url and cached_proc and cached_proc.poll() is None:
        return _resp(cached_url, getattr(app_state, "mobile_tunnel_provider", "tunnel"))

    # 3. Try starting ngrok (in a visible terminal window on Windows so the user can monitor/keep it open)
    ngrok_bin = _find_ngrok_binary()
    if ngrok_bin:
        if os.name == "nt":
            proc = subprocess.Popen(
                ["cmd", "/k", ngrok_bin, "http", str(port)],
                creationflags=subprocess.CREATE_NEW_CONSOLE,
            )
        else:
            proc = subprocess.Popen(
                [ngrok_bin, "http", str(port)],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
        app_state.mobile_tunnel_proc = proc
        for _ in range(16):
            await asyncio.sleep(0.5)
            url = await _find_existing_ngrok_url()
            if url:
                app_state.mobile_tunnel_url = url
                app_state.mobile_tunnel_provider = "ngrok"
                return _resp(url, "ngrok")

    # 4. Fallback to cloudflared if ngrok is not installed
    cf_bin = shutil.which("cloudflared")
    if not cf_bin:
        win_cf = Path(r"C:\Program Files (x86)\cloudflared\cloudflared.exe")
        if win_cf.exists():
            cf_bin = str(win_cf)

    if cf_bin:
        proc = subprocess.Popen(
            [cf_bin, "tunnel", "--url", f"http://127.0.0.1:{port}"],
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        app_state.mobile_tunnel_proc = proc
        found_url: str | None = None
        for _ in range(30):
            line = await asyncio.to_thread(proc.stdout.readline) if proc.stdout else ""
            if not line:
                if proc.poll() is not None:
                    break
                await asyncio.sleep(0.3)
                continue
            m = re.search(r"(https://(?!api\.)[a-zA-Z0-9-]+\.trycloudflare\.com)", line)
            if m:
                found_url = m.group(1)
                break
        if found_url:
            app_state.mobile_tunnel_url = found_url
            app_state.mobile_tunnel_provider = "cloudflared"
            return _resp(found_url, "cloudflared")

    # 5. Fallback to ssh localhost.run (zero install on Windows 10/11)
    ssh_bin = shutil.which("ssh")
    if ssh_bin:
        proc = subprocess.Popen(
            [
                ssh_bin,
                "-o",
                "StrictHostKeyChecking=no",
                "-o",
                "BatchMode=yes",
                "-R",
                f"80:127.0.0.1:{port}",
                "nokey@localhost.run",
            ],
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        app_state.mobile_tunnel_proc = proc
        for _ in range(25):
            line = await asyncio.to_thread(proc.stdout.readline) if proc.stdout else ""
            if not line:
                if proc.poll() is not None:
                    break
                await asyncio.sleep(0.3)
                continue
            m = re.search(r"(https://[a-zA-Z0-9-]+\.lhr\.life)", line)
            if m:
                found_url = m.group(1)
                app_state.mobile_tunnel_url = found_url
                app_state.mobile_tunnel_provider = "localhost.run"
                return _resp(found_url, "localhost.run")

    # 6. Final fallback: Local Wi-Fi LAN IP
    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.connect(("8.8.8.8", 80))
        lan_ip = sock.getsockname()[0]
        sock.close()
        lan_url = f"http://{lan_ip}:{port}"
        app_state.mobile_tunnel_url = lan_url
        app_state.mobile_tunnel_provider = "local-wifi"
        return _resp(lan_url, "local-wifi")
    except Exception:
        pass

    raise HTTPException(
        status_code=500,
        detail="Could not start ngrok, cloudflared, or localhost.run tunnel.",
    )


@router.get("/export/appointments.csv")
async def export_appointments_csv(request: Request) -> Response:
    cols = ["id", "customer_name", "phone", "visit_type", "location", "service_needed", "scheduled_date", "scheduled_time", "status", "notes"]
    csv_text = rows_to_csv(request.app.state.db.list_appointments(), cols)
    return Response(content=csv_text, media_type="text/csv", headers={"Content-Disposition": "attachment; filename=appointments.csv"})


@router.post("/catalog/redesign")
async def analyze_uploaded_room(
    request: Request,
    file: UploadFile = File(...),
    prompt: str = Form("Suggest interior design options for this room"),
    language: str = Form("en"),
) -> dict[str, Any]:
    ok_meta, meta_reason = is_safe_media_metadata(file.content_type or "", file.filename or "")
    if not ok_meta:
        raise HTTPException(status_code=400, detail=f"Blocked file: {meta_reason}")
    img_bytes = await file.read()
    if len(img_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds maximum allowed size")
    ok_magic, magic_reason = validate_magic_bytes(img_bytes, "image")
    if not ok_magic:
        raise HTTPException(status_code=400, detail=f"Invalid image file: {magic_reason}")
    vision = await analyze_room_with_gemini(
        img_bytes,
        file.content_type or "image/jpeg",
        prompt,
        language,
        request.app.state.registry,
    )
    matched = match_catalog_item(f"{prompt} {vision.get('analysis', '')}", request.app.state.active_business_id)
    return {
        "analysis": vision["analysis"],
        "recommendation": vision["recommendation"],
        "vision_provider": vision["provider"],
        "matched_catalog_url": f"/catalog/{matched['filename']}" if matched else None,
        "matched_catalog_title": matched["title"] if matched else None,
    }
