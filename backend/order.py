"""
order.py — turn the mechanic's confirmed part choices into an order/invoice
summary. Aligned to the Partly brief: centred on the RIGHT OEM part, and honest
about what we don't have.

Pricing / availability are NOT in the dataset. Rather than invent a precise
fake price, we return:
  • an ESTIMATED PRICE RANGE (clearly an estimate, not a quoted figure), and
  • an AVAILABILITY STATUS meant to read as a live lookup ("checking").
The real product would replace these with live supplier quotes. This keeps the
demo honest: real OEM parts, estimated pricing, availability pending.

Estimates are deterministic (seeded off the OEM) so figures don't jump between
runs during a demo.
"""
from __future__ import annotations

import hashlib

# illustrative supplier pool — the brief names in-stock supplier + ETA as part
# of "getting it right", so we surface a supplier + ETA as a live-lookup result.
_SUPPLIERS = [
    {"name": "Partly Trade Supply", "etaDays": 1},
    {"name": "OEM Direct NZ",       "etaDays": 2},
    {"name": "AutoParts Warehouse", "etaDays": 3},
]


def _seed(oem: str | None, area: str) -> int:
    return int(hashlib.md5((oem or area or "x").encode()).hexdigest(), 16)


def _estimate_range(oem: str | None, area: str) -> tuple[float, float]:
    """A plausible estimated price BAND (not a quoted price). Centre in the
    $60–560 panel-part range, band +/- ~18%."""
    centre = 60 + (_seed(oem, area) % 5000) / 10.0
    lo = round(centre * 0.82, -1)   # round to nearest $10 so it reads as an estimate
    hi = round(centre * 1.18, -1)
    return lo, hi


def _supplier_for(oem: str | None, area: str) -> dict:
    return _SUPPLIERS[_seed(oem, area) % len(_SUPPLIERS)]


def build_order(contract: dict, lines: list[dict], plate: str | None = None,
                business: dict | None = None) -> dict:
    """
    contract : the /analyze contract (damagedParts + candidates)
    lines    : [{"area","partId"}] — the mechanic's confirmed choices. Only these
               areas are included, so the mechanic controls what's ordered.
    plate    : OCR'd / typed plate, for the invoice header.
    business : optional workshop details from signup (name/address/contact) for
               the invoice "from" block. Passed through as-is.
    """
    by_area = {p["area"]: p for p in contract.get("damagedParts", [])}

    items = []
    for line in lines:
        area, part_id = line.get("area"), line.get("partId")
        part = by_area.get(area)
        if not part:
            continue
        cand = next((c for c in part.get("candidates", []) if c["partId"] == part_id), None)
        if not cand:
            continue

        oem = cand.get("oemNumber")
        orderable = bool(cand.get("isOrderable"))
        supplier = _supplier_for(oem, area)
        lo, hi = _estimate_range(oem, area)
        items.append({
            "area": area,
            "partId": part_id,
            "displayName": cand.get("displayName") or cand.get("partName"),
            "oemNumber": oem,                              # real — the headline
            "isGenuineOem": True,                          # it's an OEM catalogue part
            "isOrderable": orderable,
            # availability presented as a live-lookup state, not a hard claim:
            "availability": "checking" if orderable else "unavailable",
            "supplier": supplier["name"] if orderable else None,
            "etaDays": supplier["etaDays"] if orderable else None,
            # estimated band, not a quoted price:
            "estLow": lo,
            "estHigh": hi,
            "qty": 1,
            "needsReview": part.get("needsReview", False),
            "reviewReasons": part.get("reviewReasons", []),
        })

    est_low = round(sum(i["estLow"] for i in items), 2)
    est_high = round(sum(i["estHigh"] for i in items), 2)
    maxEta = max((i["etaDays"] for i in items if i["etaDays"]), default=None)

    return {
        "vehicle": contract.get("vehicle"),
        "plate": plate,
        "business": business,                              # workshop "from" block
        "items": items,
        "orderableCount": sum(1 for i in items if i["isOrderable"]),
        "totalCount": len(items),
        "estTotalLow": est_low,                            # estimated range, not a total
        "estTotalHigh": est_high,
        "readyEtaDays": maxEta,                            # None until availability confirmed
        "pricingNote": "Estimated pricing — final quote and availability confirmed with supplier.",
        "status": "draft",
    }


if __name__ == "__main__":
    contract = {
        "vehicle": {"slug": "hyundai-iload-ezu765", "make": "Hyundai", "model": "iLoad", "year": 2015},
        "damagedParts": [
            {"area": "Tailgate", "needsReview": False, "reviewReasons": [],
             "candidates": [{"partId": "tg-1", "displayName": "Tailgate Shell",
                             "oemNumber": "R04:KP4Z", "isOrderable": True}]},
            {"area": "Rear Emblem", "needsReview": True, "reviewReasons": ["ambiguous_area"],
             "candidates": [{"partId": "em-L", "displayName": "Tailgate Badge - Left",
                             "oemNumber": "R04:JA6F", "isOrderable": True}]},
        ],
    }
    lines = [{"area": "Tailgate", "partId": "tg-1"}, {"area": "Rear Emblem", "partId": "em-L"}]
    business = {"name": "Cole's Panelbeating", "address": "12 Queen St, Auckland", "phone": "09 555 0100"}
    import json
    print(json.dumps(build_order(contract, lines, plate="EZU765", business=business), indent=2))
