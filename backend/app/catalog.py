"""Visual Interior Catalog matching and static listing."""

from __future__ import annotations

from pathlib import Path
from typing import Any

CATALOG_DIR = Path(__file__).resolve().parent.parent / "catalog"
CATALOG_DIR.mkdir(parents=True, exist_ok=True)

CATALOG_ITEMS: list[dict[str, Any]] = [
    {
        "id": "roller-zebra-blinds",
        "business_id": "demo_studio",
        "title": "Zebra & Roller Window Blinds",
        "filename": "roller-zebra-blinds.png",
        "keywords": ["blind", "blinds", "roller", "zebra", "window", "బ్లైండ్స్", "బ్లైండ్", "ब्लाइंड्स"],
        "caption": "Demo Design Studio — Zebra & Roller Window Blinds starting from Rs. 85-220/sq.ft.",
    },
    {
        "id": "modular-kitchen",
        "business_id": "demo_studio",
        "title": "Contemporary Acrylic & Walnut Modular Kitchen",
        "filename": "modular-kitchen.png",
        "keywords": ["kitchen", "modular", "cabinet", "కిచెన్", "మాడ్యులర్", "किचन"],
        "caption": "Demo Design Studio — Marine Ply Modular Kitchen with Acrylic & Walnut finishes.",
    },
    {
        "id": "false-ceiling-cove",
        "business_id": "demo_studio",
        "title": "Gypsum False Ceiling with Warm Cove Lighting",
        "filename": "false-ceiling-cove.png",
        "keywords": ["ceiling", "false", "gypsum", "pop", "cove", "సీలింగ్", "सीलिंग"],
        "caption": "Demo Design Studio — Gypsum & POP False Ceiling with warm LED cove lighting (Rs. 85-160/sq.ft).",
    },
    {
        "id": "custom-curtains-sofa",
        "business_id": "demo_studio",
        "title": "Designer Curtains, Wallpaper & L-Shaped Sofa",
        "filename": "custom-curtains-sofa.png",
        "keywords": ["curtain", "curtains", "sofa", "wallpaper", "drape", "కర్టెన్", "కర్టెన్లు", "సోఫా", "पर्दे", "सोफा"],
        "caption": "Demo Design Studio — Custom Designer Curtains, 3D Wallpapers & Living Room Upholstery.",
    },
]

IMAGE_REQUEST_TRIGGERS = (
    "photo", "photos", "image", "images", "pic", "pics", "picture", "pictures",
    "catalog", "catalogue", "sample", "samples", "show me", "send me", "design",
    "ఫోటో", "ఫోటోలు", "డిజైన్", "చూపించు", "పంపండి",
    "फोटो", "तस्वीर", "डिज़ाइन", "दिखाओ",
)


def wants_image(text: str) -> bool:
    lower = text.lower()
    return any(t in lower for t in IMAGE_REQUEST_TRIGGERS)


def match_catalog_item(text: str, business_id: str | None = None) -> dict[str, Any] | None:
    lower = text.lower()
    for item in CATALOG_ITEMS:
        if business_id and item["business_id"] != business_id:
            continue
        if any(kw in lower for kw in item["keywords"]):
            path = CATALOG_DIR / item["filename"]
            if path.exists():
                return {**item, "path": path}
    for item in CATALOG_ITEMS:
        if any(kw in lower for kw in item["keywords"]):
            path = CATALOG_DIR / item["filename"]
            if path.exists():
                return {**item, "path": path}
    return None


def list_catalog_files() -> list[dict[str, Any]]:
    items = []
    known_files = {c["filename"]: c for c in CATALOG_ITEMS}
    for p in sorted(CATALOG_DIR.glob("*.png"), key=lambda x: x.stat().st_mtime, reverse=True):
        meta = known_files.get(p.name, {})
        items.append({
            "filename": p.name,
            "title": meta.get("title") or p.stem.replace("-", " ").title(),
            "business_id": meta.get("business_id", "catalog"),
            "caption": meta.get("caption", "Curated interior design catalog item"),
            "url": f"/catalog/{p.name}",
        })
    return items
