"""WAHA webhook handler: Voice -> Voice (same language), Text -> Text."""

from __future__ import annotations

import hmac
import logging
from typing import Any

from fastapi import APIRouter, HTTPException, Request

from ..ai_agent import detect_text_language, extract_lead_signals, extract_quote_request
from ..catalog import match_catalog_item, wants_image
from ..quote_pdf import generate_quote_pdf
from ..guardrails import (
    MAX_AUDIO_BYTES,
    MAX_IMAGE_BYTES,
    detect_prompt_injection,
    detect_untrusted_link,
    is_safe_media_metadata,
    safe_deflection,
    sanitize_output,
    validate_magic_bytes,
)
from ..vision_redesign import analyze_room_with_gemini

logger = logging.getLogger("waha_webhook")
router = APIRouter(prefix="/webhook", tags=["webhook"])


def _is_voice_message(payload: dict[str, Any]) -> bool:
    msg_type = (payload.get("type") or payload.get("_data", {}).get("type") or "").lower()
    if msg_type in ("ptt", "audio"):
        return True
    media = payload.get("media") or {}
    mimetype = (media.get("mimetype") or "").lower()
    return bool(payload.get("hasMedia") and mimetype.startswith("audio/"))


def _is_image_message(payload: dict[str, Any]) -> bool:
    msg_type = (payload.get("type") or payload.get("_data", {}).get("type") or "").lower()
    if msg_type == "image":
        return True
    media = payload.get("media") or {}
    mimetype = (media.get("mimetype") or "").lower()
    return bool(payload.get("hasMedia") and mimetype.startswith("image/"))


def _verify_webhook_secret(request: Request) -> None:
    secret = (getattr(request.app.state.settings, "waha_webhook_secret", "") or "").strip()
    if not secret:
        return
    provided = (
        request.headers.get("x-webhook-secret")
        or request.query_params.get("secret")
        or ""
    ).strip()
    if not provided or not hmac.compare_digest(provided, secret):
        raise HTTPException(status_code=401, detail="Invalid webhook secret")


@router.post("/waha")
async def handle_waha_webhook(request: Request) -> dict[str, Any]:
    _verify_webhook_secret(request)
    body = await request.json()
    event = body.get("event")
    if event != "message":
        return {"status": "ignored", "event": event}

    payload = body.get("payload") or {}
    if payload.get("fromMe"):
        return {"status": "ignored", "reason": "fromMe"}

    chat_id: str = payload.get("from") or ""
    if not chat_id or chat_id.endswith("@g.us") or chat_id == "status@broadcast":
        return {"status": "ignored", "reason": "non-direct-chat"}

    app_state = request.app.state
    db = app_state.db
    waha = app_state.waha
    voice = app_state.voice
    agent = app_state.agent

    contact_name = payload.get("_data", {}).get("notifyName") or ""
    phone = chat_id.split("@")[0]

    if chat_id.endswith("@lid"):
        resolved_pn = await waha.resolve_lid_to_phone(chat_id)
        if not resolved_pn:
            raw_key = payload.get("_data", {}).get("key") or {}
            for alt_key in ("remoteJidAlt", "senderPn", "participantAlt"):
                cand = str(raw_key.get(alt_key) or "").strip()
                if cand and not cand.endswith("@lid"):
                    resolved_pn = cand
                    break
        if resolved_pn:
            phone = resolved_pn.split("@")[0].split(":")[0]

    if not db.is_number_whitelisted(phone):
        logger.info("Ignoring non-whitelisted number: %s (chat_id=%s)", phone, chat_id)
        return {"status": "ignored", "reason": "not_whitelisted", "phone": phone}

    is_voice = _is_voice_message(payload)
    is_image = _is_image_message(payload)
    provider_trace: list[str] = []

    if is_image:
        media = payload.get("media") or {}
        media_url = media.get("url") or ""
        if not media_url:
            return {"status": "error", "reason": "missing_image_url"}
        ok_meta, meta_reason = is_safe_media_metadata(media.get("mimetype") or "", media.get("filename") or "")
        if not ok_meta:
            db.log_security_event(chat_id, "blocked_media", meta_reason)
            await waha.send_text(chat_id, "For security reasons, we only accept standard PNG/JPG photos.")
            return {"status": "blocked_media", "reason": meta_reason}
        try:
            img_bytes = await waha.download_media(media_url, max_bytes=MAX_IMAGE_BYTES)
        except ValueError as exc:
            db.log_security_event(chat_id, "media_size_cap", str(exc))
            await waha.send_text(chat_id, "That file is too large. Please send a standard room photo under 8 MB.")
            return {"status": "blocked_media", "reason": str(exc)}
        ok_magic, magic_reason = validate_magic_bytes(img_bytes, "image")
        if not ok_magic:
            db.log_security_event(chat_id, "disguised_media", magic_reason)
            await waha.send_text(chat_id, "For security reasons, we could not process that file. Please send a valid JPG or PNG photo.")
            return {"status": "blocked_media", "reason": magic_reason}
        caption = (payload.get("body") or payload.get("caption") or "").strip()
        lang = detect_text_language(caption) if caption else "en"
        db.upsert_chat(chat_id=chat_id, contact_name=contact_name, phone=phone, language=lang)
        db.add_message(
            chat_id=chat_id,
            direction="inbound",
            msg_type="image",
            text_content=caption or "[Room Photo]",
            language=lang,
        )
        if not db.is_ai_enabled(chat_id):
            return {"status": "paused_for_human", "chat_id": chat_id}

        vision = await analyze_room_with_gemini(
            img_bytes,
            media.get("mimetype") or "image/jpeg",
            caption,
            lang,
            app_state.registry,
        )
        provider_trace.append(f"VISION:{vision['provider']}")
        if vision.get("analysis"):
            app_state.memory_rag.upsert_mag_fact(chat_id, "last_room_photo", vision["analysis"], source="vision")
        reply_text = sanitize_output(vision["recommendation"])
        await waha.send_text(chat_id, reply_text)

        profile = app_state.get_active_profile()
        item = match_catalog_item(f"{caption} {vision.get('analysis', '')}", profile.get("id"))
        if item:
            await waha.send_image(
                chat_id,
                item["path"].read_bytes(),
                caption=item["caption"],
                filename=item["filename"],
            )
            provider_trace.append(f"CATALOG:{item['id']}")

        db.add_message(
            chat_id=chat_id,
            direction="outbound",
            msg_type="image",
            text_content=reply_text,
            language=lang,
            provider_info=", ".join(provider_trace),
        )
        return {"status": "replied", "chat_id": chat_id, "mode": "image_analysis", "providers": provider_trace}

    if is_voice:
        media = payload.get("media") or {}
        media_url = media.get("url") or ""
        if not media_url:
            return {"status": "error", "reason": "missing_media_url"}
        ok_meta, meta_reason = is_safe_media_metadata(media.get("mimetype") or "", media.get("filename") or "")
        if not ok_meta:
            db.log_security_event(chat_id, "blocked_audio", meta_reason)
            return {"status": "blocked_media", "reason": meta_reason}
        try:
            audio_bytes = await waha.download_media(media_url, max_bytes=MAX_AUDIO_BYTES)
        except ValueError as exc:
            db.log_security_event(chat_id, "audio_size_cap", str(exc))
            return {"status": "blocked_media", "reason": str(exc)}
        ok_magic, magic_reason = validate_magic_bytes(audio_bytes, "audio")
        if not ok_magic:
            db.log_security_event(chat_id, "disguised_audio", magic_reason)
            return {"status": "blocked_media", "reason": magic_reason}
        user_text, lang, stt_prov = await voice.transcribe_and_detect(audio_bytes)
        provider_trace.append(f"STT:{stt_prov}")
    else:
        # Block non-audio/non-image attachments (e.g. .zip bombs, .exe, .html)
        if payload.get("hasMedia"):
            media = payload.get("media") or {}
            db.log_security_event(chat_id, "blocked_attachment", f"{media.get('mimetype','')} {media.get('filename','')}")
            await waha.send_text(chat_id, "For security reasons, we only accept text, voice notes, and standard JPG/PNG room photos.")
            return {"status": "blocked_media", "reason": "unsupported_attachment"}
        user_text = (payload.get("body") or "").strip()
        if not user_text:
            return {"status": "ignored", "reason": "empty_text"}
        lang = detect_text_language(user_text)

    # Input Guardrails: Prompt Injection & Untrusted External Links
    inj = detect_prompt_injection(user_text)
    if inj:
        db.log_security_event(chat_id, "prompt_injection", inj)
        reply = safe_deflection("prompt_injection", lang)
        await waha.send_text(chat_id, reply)
        return {"status": "blocked_injection", "reason": inj}

    bad_link = detect_untrusted_link(user_text)
    if bad_link:
        db.log_security_event(chat_id, "untrusted_link", bad_link)
        reply = safe_deflection("untrusted_link", lang)
        await waha.send_text(chat_id, reply)
        return {"status": "blocked_link", "reason": bad_link}

    db.upsert_chat(chat_id=chat_id, contact_name=contact_name, phone=phone, language=lang)
    db.add_message(
        chat_id=chat_id,
        direction="inbound",
        msg_type="voice" if is_voice else "text",
        text_content=user_text,
        language=lang,
        provider_info=", ".join(provider_trace),
    )

    signals = extract_lead_signals(user_text)
    db.upsert_lead(chat_id=chat_id, name=contact_name, phone=phone, language=lang, **signals)
    app_state.memory_rag.record_mag_from_signals(chat_id, lang, signals)
    profile = app_state.get_active_profile()
    app_state.memory_rag.reflect_and_learn(chat_id, profile.get("id", "demo_studio"), user_text)
    extra_context_parts: list[str] = []
    if signals.get("status") == "visit_booked":
        target_date = signals.get("scheduled_date") or "Today"
        slot_info = db.get_available_slots(target_date)
        chosen_time = signals.get("scheduled_time") or ""
        if not chosen_time and slot_info["available"]:
            chosen_time = slot_info["available"][0]
            signals["scheduled_time"] = chosen_time
        extra_context_parts.append(
            f"Appointment slots for {target_date}: available={', '.join(slot_info['available']) or 'none'}; booked={', '.join(slot_info['booked']) or 'none'}."
        )
        db.create_or_update_appointment_from_chat(
            chat_id=chat_id,
            customer_name=contact_name,
            phone=phone,
            business_id=profile.get("id", "demo_studio"),
            visit_type=signals.get("visit_type", "site_visit"),
            location=signals.get("location", ""),
            service_needed=signals.get("service_needed", ""),
            scheduled_date=target_date,
            scheduled_time=chosen_time,
            notes=user_text[:200],
        )

    quote_req = extract_quote_request(user_text)
    if quote_req:
        total_est = round(quote_req["area_sqft"] * quote_req["rate_per_sqft"], 2)
        extra_context_parts.append(
            f"A branded PDF estimate for {quote_req['service']} ({quote_req['area_sqft']} sq.ft @ Rs {quote_req['rate_per_sqft']:.0f}/sq.ft = Rs {total_est:,.0f}) is being attached right now."
        )
        db.upsert_lead(chat_id=chat_id, status="quoted")

    if not db.is_ai_enabled(chat_id):
        return {"status": "paused_for_human", "chat_id": chat_id}

    # Match curated catalog photo if customer asked for visuals
    pending_image: tuple[bytes, str, str, str] | None = None
    if wants_image(user_text):
        item = match_catalog_item(user_text, profile.get("id"))
        if item:
            pending_image = (
                item["path"].read_bytes(),
                item["caption"],
                item["filename"],
                f"CATALOG:{item['id']}",
            )

    history = db.get_messages(chat_id, limit=10)
    try:
        reply_text, llm_prov = await agent.generate_reply(
            profile,
            history,
            user_text,
            lang,
            is_voice=is_voice,
            chat_id=chat_id,
            memory_rag=app_state.memory_rag,
            image_attached=pending_image is not None,
            extra_context="\n".join(extra_context_parts),
        )
        reply_text = sanitize_output(reply_text)
        provider_trace.append(f"LLM:{llm_prov}")

        if is_voice:
            ogg_bytes, tts_prov = await voice.synthesize_voice(reply_text, lang)
            provider_trace.append(f"TTS:{tts_prov}")
            await waha.send_voice(chat_id, ogg_bytes)
            out_type = "voice"
        else:
            await waha.send_text(chat_id, reply_text)
            out_type = "text"

        if quote_req:
            pdf_bytes = generate_quote_pdf(
                business_name=profile.get("name", "Demo Design Studio"),
                business_address=profile.get("address", "123 Main Street, Downtown"),
                business_phone=profile.get("phone", ""),
                customer_name=contact_name,
                customer_phone=phone,
                service=quote_req["service"],
                area_sqft=quote_req["area_sqft"],
                rate_per_sqft=quote_req["rate_per_sqft"],
            )
            await waha.send_file(
                chat_id,
                pdf_bytes,
                caption=f"Estimate: {quote_req['service']} ({quote_req['area_sqft']} sq.ft)",
                filename="Showroom-Estimate.pdf",
            )
            provider_trace.append("QUOTE:PDF")

        if pending_image is not None:
            img_bytes, caption, fname, trace_tag = pending_image
            await waha.send_image(chat_id, img_bytes, caption=caption, filename=fname)
            provider_trace.append(trace_tag)

        db.add_message(
            chat_id=chat_id,
            direction="outbound",
            msg_type=out_type,
            text_content=reply_text,
            language=lang,
            provider_info=", ".join(provider_trace),
        )

        return {
            "status": "replied",
            "chat_id": chat_id,
            "mode": out_type,
            "language": lang,
            "providers": provider_trace,
        }
    except Exception as exc:
        logger.exception("Webhook reply pipeline failed for %s: %s", chat_id, exc)
        return {
            "status": "error_logged",
            "chat_id": chat_id,
            "detail": str(exc)[:200],
        }


@router.post("/missed-call")
async def handle_missed_call_webhook(request: Request) -> dict[str, Any]:
    """Trigger an instant WhatsApp follow-up when a whitelisted caller is missed/declined."""
    _verify_webhook_secret(request)
    body = await request.json()
    raw_phone = str(body.get("phone") or "").strip()
    caller_name = str(body.get("caller_name") or "").strip()
    if not raw_phone:
        return {"status": "ignored", "reason": "missing_phone"}

    app_state = request.app.state
    db = app_state.db
    if not db.is_number_whitelisted(raw_phone):
        return {"status": "ignored", "reason": "not_whitelisted", "phone": raw_phone}

    digits = "".join(ch for ch in raw_phone if ch.isdigit())
    if len(digits) == 11 and digits.startswith("0"):
        digits = f"91{digits[1:]}"
    elif len(digits) == 10:
        digits = f"91{digits}"
    chat_id = f"{digits}@c.us"
    profile = app_state.get_active_profile()
    persona = profile.get("persona_name") or "our coordinator"
    biz_name = profile.get("name") or "our showroom"
    reply_text = (
        f"Hi{' ' + caller_name if caller_name else ''}! Sorry I missed your call just now — "
        f"this is {persona} from {biz_name}. Let me know what interior work you're looking for and I'll help right away!"
    )
    await app_state.waha.send_text(chat_id, reply_text)
    db.upsert_chat(chat_id=chat_id, contact_name=caller_name, phone=digits, language="en")
    db.add_message(
        chat_id=chat_id,
        direction="outbound",
        msg_type="text",
        text_content=reply_text,
        language="en",
        provider_info="MISSED_CALL:WAHA",
    )
    return {"status": "sent", "chat_id": chat_id, "reply": reply_text}
