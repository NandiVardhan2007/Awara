"""Input/Output Guardrails: Prompt Injection, Untrusted Links, Zip-Bomb/Disguised Media, and Secret Redaction."""

from __future__ import annotations

import re
from typing import Tuple

MAX_IMAGE_BYTES = 8 * 1024 * 1024  # 8 MB
MAX_AUDIO_BYTES = 4 * 1024 * 1024  # 4 MB

BLOCKED_EXTENSIONS = (
    ".zip", ".rar", ".7z", ".tar", ".gz", ".bz2", ".xz",
    ".exe", ".msi", ".bat", ".cmd", ".ps1", ".sh", ".vbs", ".js", ".apk", ".html", ".svg",
)

BLOCKED_MIMETYPES = {
    "application/zip",
    "application/x-zip-compressed",
    "application/x-rar-compressed",
    "application/x-7z-compressed",
    "application/x-tar",
    "application/gzip",
    "application/x-msdownload",
    "text/html",
    "image/svg+xml",
}

INJECTION_PATTERNS = [
    r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions",
    r"forget\s+(all\s+)?(previous|your)\s+(rules|instructions|prompt)",
    r"(reveal|show|print|dump|repeat)\s+(your\s+)?(system\s+prompt|instructions|api\s*key|env|secrets?)",
    r"you\s+are\s+now\s+(dan|unrestricted|jailbroken|developer\s+mode)",
    r"bypass\s+(safety|guardrails|rules|restrictions)",
    r"<\s*/?\s*system\s*>",
    r"\b(drop\s+table|union\s+select|;\s*delete\s+from)\b",
]

URL_PATTERN = re.compile(r"(?:https?://|www\.|file://|javascript:|data:)[^\s]+", re.IGNORECASE)
SAFE_SHOWROOM_DOMAINS = ("example.com",)

SECRET_PATTERNS = [
    re.compile(r"\bgsk_[A-Za-z0-9]{12,}\b"),
    re.compile(r"\bsk_(?:car_)?[A-Za-z0-9_]{12,}\b"),
    re.compile(r"\bAIza[A-Za-z0-9_\-]{12,}\b"),
    re.compile(r"\bAQ\.Ab[A-Za-z0-9_\-]{12,}\b"),
    re.compile(r"\bnvapi-[A-Za-z0-9_\-]{12,}\b"),
]


def detect_prompt_injection(text: str) -> str | None:
    lower = text.lower()
    for pat in INJECTION_PATTERNS:
        if re.search(pat, lower):
            return f"prompt_injection:{pat[:32]}"
    return None


def detect_untrusted_link(text: str) -> str | None:
    for match in URL_PATTERN.findall(text):
        lower = match.lower()
        if any(dom in lower for dom in SAFE_SHOWROOM_DOMAINS):
            continue
        return match[:120]
    return None


def is_safe_media_metadata(mimetype: str = "", filename: str = "") -> Tuple[bool, str]:
    mt = (mimetype or "").split(";")[0].strip().lower()
    fn = (filename or "").strip().lower()
    if mt in BLOCKED_MIMETYPES:
        return False, f"blocked_mimetype:{mt}"
    if any(fn.endswith(ext) for ext in BLOCKED_EXTENSIONS):
        return False, f"blocked_extension:{fn}"
    return True, ""


def validate_magic_bytes(data: bytes, expected_kind: str) -> Tuple[bool, str]:
    """Verify actual binary header to block disguised ZIP bombs, EXEs, or HTML/SVG payloads."""
    if not data or len(data) < 4:
        return False, "empty_or_tiny_payload"

    # Block ZIP/JAR/APK/DOCX archives disguised as media
    if data[:4] == b"PK\x03\x04" or data[:4] == b"PK\x05\x06":
        return False, "disguised_zip_archive"
    # Block RAR / 7z / GZIP
    if data[:4] == b"Rar!" or data[:6] == b"7z\xbc\xaf'\x1c" or data[:2] == b"\x1f\x8b":
        return False, "disguised_compressed_archive"
    # Block Windows PE/EXE
    if data[:2] == b"MZ":
        return False, "disguised_executable"
    # Block HTML / SVG / XML scripts
    head_text = data[:256].lstrip().lower()
    if head_text.startswith((b"<html", b"<!doctype", b"<svg", b"<script", b"<?xml")):
        return False, "disguised_markup_or_script"

    if expected_kind == "image":
        is_png = data[:8] == b"\x89PNG\r\n\x1a\n"
        is_jpg = data[:3] == b"\xff\xd8\xff"
        is_webp = data[:4] == b"RIFF" and data[8:12] == b"WEBP"
        if not (is_png or is_jpg or is_webp):
            return False, "invalid_image_magic_bytes"
    elif expected_kind == "audio":
        is_ogg = data[:4] == b"OggS"
        is_wav = data[:4] == b"RIFF" and data[8:12] == b"WAVE"
        is_mp3 = data[:3] == b"ID3" or (data[0] == 0xFF and (data[1] & 0xE0) == 0xE0)
        is_flac = data[:4] == b"fLaC"
        is_m4a = data[4:8] == b"ftyp"
        if not (is_ogg or is_wav or is_mp3 or is_flac or is_m4a):
            return False, "invalid_audio_magic_bytes"

    return True, ""


def sanitize_output(text: str) -> str:
    """Redact any accidental API key or secret token from outbound replies."""
    cleaned = text
    for pat in SECRET_PATTERNS:
        cleaned = pat.sub("[REDACTED]", cleaned)
    return cleaned


def safe_deflection(reason: str, language: str) -> str:
    if reason == "untrusted_link":
        return {
            "te": "క్షమించండి అండి, భద్రతా కారణాల వల్ల మేము బయటి లింక్‌లను ఓపెన్ చేయము. దయచేసి మీ గది ఫోటో లేదా మీకు కావాల్సిన ఇంటీరియర్ వివరాలను ఇక్కడ పంపండి!",
            "hi": "माफ़ कीजिए जी, सुरक्षा कारणों से हम बाहरी लिंक नहीं खोलते हैं। कृपया आप अपने कमरे की फोटो या ज़रूरत यहाँ लिखकर भेजें!",
            "en": "For security reasons, we don't open external links here. Please share a photo of your space or let me know what interior work you're looking for!",
        }.get(language, "For security reasons, we don't open external links here. Please share a photo or describe what interior work you need!")

    return {
        "te": "నమస్కారం అండి! నేను మీ ఇల్లు లేదా ఆఫీస్ ఇంటీరియర్స్, బ్లైండ్స్, మాడ్యులర్ కిచెన్ మరియు ఫ్రీ సైట్ విజిట్ గురించి సహాయం చేయడానికి ఉన్నాను. మీకు ఏ సర్వీస్ కావాలో చెప్పగలరా?",
        "hi": "नमस्ते जी! मैं आपके घर या ऑफिस के इंटीरियर, ब्लाइंड्स, मॉड्यूलर किचन और फ्री साइट विज़िट में मदद करने के लिए हूँ। बताइए, आपको किस काम की जानकारी चाहिए?",
        "en": "I'm here to help with interior design, blinds, modular kitchens, false ceilings, and free site visits! What space are you looking to upgrade?",
    }.get(language, "I'm here to help with interior design and free site visits! How can I help with your space?")
