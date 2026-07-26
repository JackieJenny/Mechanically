"""
purchase_order.py — turn a placed order into REAL purchase-order documents.

The brief's core problem is the parts ORDER, not the repair. "Place order" used
to just claim success; now it does a real thing:

  1. SPLIT the order by supplier (5 parts across 3 suppliers -> 3 POs). Different
     supplier = different order, so each supplier gets only their lines.
  2. Generate a real PO PDF per supplier (reportlab).
  3. Optionally EMAIL each supplier their PO (Resend). Email is best-effort: if no
     RESEND_API_KEY is set, we skip sending and still return the PDFs, so the demo
     never breaks on a mail hiccup.

The mechanic taps once; the fan-out to suppliers happens here. That consolidation
is the point — it removes the "juggle five supplier websites" headache.

Setup for real email (optional):
  pip install reportlab requests --break-system-packages
  export RESEND_API_KEY=...        # from resend.com (free tier)
  export PO_FROM_EMAIL="orders@yourdomain"   # a Resend-verified sender
Without these, PDFs are still generated and returned.
"""
from __future__ import annotations

import os
import io
import base64
import datetime as _dt

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
)

PURPLE = colors.HexColor("#5B4FE5")
INK = colors.HexColor("#111111")
GREY = colors.HexColor("#666666")


def _po_number(supplier_id: str, seq: int) -> str:
    stamp = _dt.datetime.now().strftime("%Y%m%d")
    return f"PO-{stamp}-{supplier_id[:3].upper()}-{seq:02d}"


def split_by_supplier(order: dict) -> dict[str, dict]:
    """Group an order's items by chosen supplier -> {supplierId: {supplier, items}}."""
    groups: dict[str, dict] = {}
    for it in order.get("items", []):
        sid = it.get("supplierId") or "unassigned"
        g = groups.setdefault(sid, {"supplierId": sid, "supplier": it.get("supplier") or "Supplier", "items": []})
        g["items"].append(it)
    return groups


def _build_pdf(po_no: str, supplier: str, order: dict, items: list[dict]) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4,
                            leftMargin=20 * mm, rightMargin=20 * mm,
                            topMargin=18 * mm, bottomMargin=18 * mm)
    styles = getSampleStyleSheet()
    h1 = ParagraphStyle("h1", parent=styles["Title"], textColor=INK, fontSize=22, alignment=0)
    label = ParagraphStyle("label", parent=styles["Normal"], textColor=GREY, fontSize=8, leading=11)
    strong = ParagraphStyle("strong", parent=styles["Normal"], textColor=INK, fontSize=11, leading=14)
    small = ParagraphStyle("small", parent=styles["Normal"], textColor=GREY, fontSize=9, leading=12)

    biz = order.get("business") or {}
    v = order.get("vehicle") or {}
    story = []

    story.append(Paragraph("Purchase Order", h1))
    story.append(Paragraph(f"{po_no}", small))
    story.append(Spacer(1, 10))

    # from / to / vehicle block as a 3-col table
    from_lines = [biz.get("name") or "Workshop", biz.get("address") or "", biz.get("phone") or "", biz.get("email") or ""]
    from_txt = "<br/>".join([x for x in from_lines if x])
    to_txt = supplier
    veh_txt = f"{v.get('make','')} {v.get('model','')} {v.get('year','')}".strip() + (f"<br/>Plate {order.get('plate')}" if order.get("plate") else "")

    meta = Table([[
        Paragraph("FROM<br/>" + from_txt, small),
        Paragraph("TO<br/>" + to_txt, small),
        Paragraph("VEHICLE<br/>" + veh_txt, small),
    ]], colWidths=[60 * mm, 50 * mm, 50 * mm])
    meta.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0)]))
    story.append(meta)
    story.append(Spacer(1, 16))

    # line items table
    rows = [["Part", "OEM ref", "Qty", "Est. price"]]
    total = 0.0
    for it in items:
        price = it.get("estPrice") or 0
        total += price
        oem = it.get("realOem") or it.get("oemNumber") or "—"
        rows.append([
            it.get("displayName") or it.get("area") or "Part",
            oem,
            str(it.get("qty", 1)),
            f"${price:,.0f}",
        ])
    rows.append(["", "", "Est. total", f"${total:,.0f}"])

    tbl = Table(rows, colWidths=[70 * mm, 55 * mm, 15 * mm, 25 * mm])
    tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), PURPLE),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("ROWBACKGROUNDS", (0, 1), (-1, -2), [colors.white, colors.HexColor("#f5f5fb")]),
        ("LINEABOVE", (0, -1), (-1, -1), 1, INK),
        ("FONTNAME", (2, -1), (-1, -1), "Helvetica-Bold"),
        ("ALIGN", (2, 0), (-1, -1), "RIGHT"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(tbl)
    story.append(Spacer(1, 14))
    story.append(Paragraph(
        "Estimated pricing — please confirm availability and final quote. "
        "This purchase order was generated from a Partly damage diagnosis.", small))

    doc.build(story)
    return buf.getvalue()


def _send_email(to_email: str, subject: str, pdf_bytes: bytes, filename: str, body: str) -> dict:
    """Best-effort send via Resend. Returns {sent, detail}. Never raises."""
    api_key = os.environ.get("RESEND_API_KEY")
    from_email = os.environ.get("PO_FROM_EMAIL", "orders@resend.dev")
    if not api_key:
        return {"sent": False, "detail": "no RESEND_API_KEY set (PDF generated, email skipped)"}
    try:
        import requests
        r = requests.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json={
                "from": from_email,
                "to": [to_email],
                "subject": subject,
                "text": body,
                "attachments": [{
                    "filename": filename,
                    "content": base64.b64encode(pdf_bytes).decode(),
                }],
            }, timeout=15,
        )
        ok = r.status_code in (200, 201)
        return {"sent": ok, "detail": r.text[:200]}
    except Exception as e:
        return {"sent": False, "detail": f"email error: {e}"}


# where demo supplier POs are emailed. Real product looks up the supplier's
# trade-desk address; for the demo everything goes to PO_DEMO_INBOX so you can
# show the emails actually arriving.
def _supplier_email(supplier_id: str) -> str:
    return os.environ.get("PO_DEMO_INBOX", "orders@resend.dev")


def place_order(order: dict, out_dir: str | None = None, public_base: str | None = None) -> dict:
    """Split the order, build one PO PDF per supplier, save it to a served folder,
    and email each (best-effort). Returns a summary incl. a URL for each PO PDF so
    the app can display them.

    out_dir     : where PDFs are written (defaults to ./generated_pos, which the
                  server mounts at /purchase-orders).
    public_base : base URL the phone can reach (e.g. http://<HOST>:8000). Used to
                  build pdfUrl for each PO.
    """
    out_dir = out_dir or os.environ.get("PO_DIR") or os.path.join(os.getcwd(), "generated_pos")
    os.makedirs(out_dir, exist_ok=True)
    public_base = public_base or os.environ.get("PO_PUBLIC_BASE", "")

    groups = split_by_supplier(order)
    results = []
    for seq, (sid, g) in enumerate(groups.items(), start=1):
        po_no = _po_number(sid, seq)
        pdf = _build_pdf(po_no, g["supplier"], order, g["items"])
        filename = f"{po_no}.pdf"
        path = os.path.join(out_dir, filename)
        try:
            with open(path, "wb") as f:
                f.write(pdf)
            saved = True
        except Exception:
            saved = False
        pdf_url = f"{public_base}/purchase-orders/{filename}" if (public_base and saved) else None
        email = _send_email(
            _supplier_email(sid),
            subject=f"{po_no} — parts order from {(order.get('business') or {}).get('name','a workshop')}",
            pdf_bytes=pdf,
            filename=filename,
            body=f"Please find attached purchase order {po_no} for {len(g['items'])} part(s).",
        )
        results.append({
            "poNumber": po_no,
            "supplier": g["supplier"],
            "supplierId": sid,
            "itemCount": len(g["items"]),
            "estTotal": round(sum((i.get("estPrice") or 0) for i in g["items"]), 2),
            "filename": filename,
            "pdfUrl": pdf_url,          # phone-reachable link to view the PO
            "savedLocally": saved,
            "emailSent": email["sent"],
            "emailDetail": email["detail"],
        })
    return {
        "placed": True,
        "poCount": len(results),
        "purchaseOrders": results,
        "emailConfigured": bool(os.environ.get("RESEND_API_KEY")),
    }


if __name__ == "__main__":
    demo_order = {
        "business": {"name": "Cole's Panelbeating", "address": "12 Queen St, Auckland",
                     "phone": "09 555 0100", "email": "cole@example.com"},
        "vehicle": {"make": "Hyundai", "model": "iLoad", "year": 2015},
        "plate": "EZU765",
        "items": [
            {"displayName": "Tailgate Shell", "oemNumber": "R04:KP4Z", "realOem": "73700-4H000",
             "estPrice": 250, "qty": 1, "supplier": "OEM Direct NZ", "supplierId": "oemdirect"},
            {"displayName": "Tailgate Badge - Left", "oemNumber": "R04:JA6F", "realOem": "86300-4H000",
             "estPrice": 210, "qty": 1, "supplier": "Partly Trade Supply", "supplierId": "partly"},
            {"displayName": "Model Badge", "oemNumber": "R04:6SER", "realOem": "86310-4H000",
             "estPrice": 90, "qty": 1, "supplier": "OEM Direct NZ", "supplierId": "oemdirect"},
        ],
    }
    import json
    print(json.dumps(place_order(demo_order), indent=2))
