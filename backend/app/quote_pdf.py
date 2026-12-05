"""Zero-dependency pure-Python PDF 1.4 generator for branded showroom estimates."""

from __future__ import annotations

from datetime import datetime
from typing import Any


def _pdf_escape(text: str) -> str:
    """Escape special characters for PDF literal strings (ASCII-safe)."""
    ascii_text = text.encode("ascii", "replace").decode("ascii")
    return ascii_text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def generate_quote_pdf(
    business_name: str,
    business_address: str,
    business_phone: str,
    customer_name: str,
    customer_phone: str,
    service: str,
    area_sqft: float,
    rate_per_sqft: float,
    notes: str = "",
) -> bytes:
    """Generate a clean single-page A4 branded estimate PDF."""
    total = round(area_sqft * rate_per_sqft, 2)
    date_str = datetime.now().strftime("%d %b %Y")
    quote_id = f"EST-{datetime.now().strftime('%m%d%H%M')}"

    lines: list[tuple[int, int, str, int, bool]] = [
        # (x, y, text, font_size, bold)
        (50, 775, business_name.upper(), 16, True),
        (50, 756, business_address[:90], 9, False),
        (50, 743, f"Phone: {business_phone}", 9, False),
        (430, 775, "ESTIMATE", 16, True),
        (430, 756, f"Ref: {quote_id}", 9, False),
        (430, 743, f"Date: {date_str}", 9, False),
        (50, 705, "PREPARED FOR", 10, True),
        (50, 689, f"Customer: {customer_name or 'Valued Client'}", 11, False),
        (50, 673, f"WhatsApp: {customer_phone}", 10, False),
        (50, 635, "DESCRIPTION", 10, True),
        (300, 635, "AREA (SQ.FT)", 10, True),
        (400, 635, "RATE (RS)", 10, True),
        (485, 635, "AMOUNT (RS)", 10, True),
        (50, 608, service[:42], 11, False),
        (300, 608, f"{area_sqft:,.1f}", 11, False),
        (400, 608, f"Rs {rate_per_sqft:,.0f}", 11, False),
        (485, 608, f"Rs {total:,.0f}", 11, True),
        (350, 560, "ESTIMATED TOTAL:", 12, True),
        (485, 560, f"Rs {total:,.0f}", 13, True),
    ]

    if notes.strip():
        lines.append((50, 515, f"Notes: {notes.strip()[:85]}", 10, False))

    lines.extend([
        (50, 465, "Terms & Next Steps:", 10, True),
        (50, 449, "1. Ballpark estimate subject to exact site measurement.", 9, False),
        (50, 435, "2. Free doorstep measurement within 24 hours.", 9, False),
        (50, 421, "3. Valid for 15 days from issue date.", 9, False),
    ])

    stream_cmds = [
        "0.85 w",
        "50 728 m 545 728 l S",
        "50 626 m 545 626 l S",
        "50 582 m 545 582 l S",
    ]
    for x, y, text, size, bold in lines:
        font = "/F2" if bold else "/F1"
        stream_cmds.append(f"BT {font} {size} Tf {x} {y} Td ({_pdf_escape(text)}) Tj ET")

    stream_bytes = "\n".join(stream_cmds).encode("latin-1", "replace")

    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n",
        f"4 0 obj\n<< /Length {len(stream_bytes)} >>\nstream\n".encode("ascii")
        + stream_bytes
        + b"\nendstream\nendobj\n",
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
        b"6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
    ]

    pdf = bytearray(b"%PDF-1.4\n")
    offsets: list[int] = [0]
    for obj in objects:
        offsets.append(len(pdf))
        pdf.extend(obj)

    xref_pos = len(pdf)
    pdf.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    pdf.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        pdf.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    pdf.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
    )
    return bytes(pdf)
