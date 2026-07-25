"""
order.py — turn the mechanic's confirmed part choices into an order/invoice
summary. Aligned to the Partly brief: the order centres on the RIGHT OEM NUMBER,
IN-STOCK supplier, and ETA (the brief's definition of "getting it right").

The mechanic confirms which candidate per area, and which areas to actually
include (they can leave off the parts we're not confident about). This builds
the final order from those choices.

Supplier / ETA / price are ILLUSTRATIVE — the dataset has no supplier or pricing
data. In the real product these come from live supplier lookups. Kept
deterministic (seeded off the OEM number) so the same part always shows the same
figures during a demo.
"""
from __future__ import annotations

import hashlib

# illustrative supplier pool — the brief names "in-stock supplier + ETA" as the
# thing that makes an order 'right', so we surface it even though it's mocked.
_SUPPLIERS = [
    {"name": "Partly Trade Supply", "etaDays": 1},
    {"name": "OEM Direct NZ",       "etaDays": 2},
    {"name": "AutoParts Warehouse", "etaDays": 3},
]


def _seed(oem: str | None, area: str) -> int:
    key = (oem or area or "x").encode()
    return int(hashlib.md5(key).hexdigest(), 16)


def _illustrative_price(oem: str | None, area: str) -> float:
    # deterministic pseudo-price in a plausible panel-part range ($40–$540)
    return round(40 + (_seed(oem, area) % 5000) / 10.0, 2)


def _supplier_for(oem: str | None, area: str) -> dict:
    return _SUPPLIERS[_seed(oem, area) % len(_SUPPLIERS)]


def build_order(contract: dict, lines: list[dict], plate: str | None = None) -> dict:
    """
    contract : the /analyze contract (has damagedParts + candidates)
    lines    : [{"area": str, "partId": str}, ...] — the mechanic's confirmed
               choices. Only areas present here are included on the invoice, so
               the mechanic controls what gets ordered (e.g. drop low-confidence
               parts).
    plate    : the OCR'd / typed number plate, for the invoice header.
    """
    by_area = {p["area"]: p for p in contract.get("damagedParts", [])}

    items = []
    for line in lines:
        area = line.get("area")
        part_id = line.get("partId")
        part = by_area.get(area)
        if not part:
            continue
        cand = next((c for c in part.get("candidates", []) if c["partId"] == part_id), None)
        if not cand:
            continue

        oem = cand.get("oemNumber")
        supplier = _supplier_for(oem, area)
        price = _illustrative_price(oem, area)
        items.append({
            "area": area,
            "partId": part_id,
            "displayName": cand.get("displayName") or cand.get("partName"),
            "oemNumber": oem,                         # the brief's headline field
            "isOrderable": bool(cand.get("isOrderable")),
            "inStock": bool(cand.get("isOrderable")),  # illustrative: orderable == in stock
            "supplier": supplier["name"],             # illustrative
            "etaDays": supplier["etaDays"],           # illustrative
            "unitPrice": price,                       # illustrative
            "qty": 1,
            "lineTotal": price,
            "needsReview": part.get("needsReview", False),
            "reviewReasons": part.get("reviewReasons", []),
        })

    subtotal = round(sum(i["lineTotal"] for i in items), 2)
    gst = round(subtotal * 0.15, 2)          # NZ GST, illustrative
    total = round(subtotal + gst, 2)
    maxEta = max((i["etaDays"] for i in items), default=0)

    return {
        "vehicle": contract.get("vehicle"),
        "plate": plate,
        "items": items,
        "orderableCount": sum(1 for i in items if i["isOrderable"]),
        "totalCount": len(items),
        "subtotal": subtotal,
        "gst": gst,
        "total": total,
        "readyEtaDays": maxEta,               # order arrives when the slowest part does
        "pricingNote": "Indicative pricing & availability — confirmed at supplier checkout.",
        "status": "draft",                    # demo: not sent to a real supplier
    }


if __name__ == "__main__":
    # smoke test with a fake contract
    contract = {
        "vehicle": {"slug": "hyundai-iload-ezu765", "make": "Hyundai", "model": "iLoad", "year": 2015},
        "damagedParts": [
            {"area": "Tailgate", "needsReview": False, "reviewReasons": [],
             "candidates": [{"partId": "tg-1", "displayName": "Tailgate Assembly",
                             "oemNumber": "72700-4H100", "isOrderable": True}]},
            {"area": "Rear Emblem", "needsReview": True, "reviewReasons": ["ambiguous_area"],
             "candidates": [{"partId": "em-L", "displayName": "Emblem - Left",
                             "oemNumber": "86310-4H000", "isOrderable": True}]},
        ],
    }
    lines = [{"area": "Tailgate", "partId": "tg-1"}, {"area": "Rear Emblem", "partId": "em-L"}]
    import json
    print(json.dumps(build_order(contract, lines, plate="EZU765"), indent=2))
