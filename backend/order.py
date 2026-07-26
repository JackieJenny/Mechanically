"""
order.py — turn the mechanic's confirmed part choices into an order/invoice
summary. Aligned to the Partly brief: centred on the RIGHT OEM part, honest about
what we don't have, and now carrying the CHOSEN SUPPLIER per line plus a real
deep-link to that part on a supplier site (see suppliers.py).

Pricing / availability are NOT in the dataset. We surface an estimated price per
supplier + stock/ETA (deterministic, seeded off the OEM so figures are stable
across a demo), and the mechanic picks a supplier. The one real thing is the
order URL: given a real OEM number it links to a live supplier search.
"""
from __future__ import annotations

from suppliers import options_for, real_oem_for


def build_order(contract: dict, lines: list[dict], plate: str | None = None,
                business: dict | None = None) -> dict:
    """
    contract : the /analyze contract (damagedParts + candidates)
    lines    : [{"area","partId","supplierId"?}] — the mechanic's confirmed
               choices. supplierId is the picked supplier (optional; falls back
               to the first/cheapest-in-stock option if absent).
    plate    : OCR'd / typed plate, for the invoice header.
    business : optional workshop details for the invoice "from" block.
    """
    by_area = {p["area"]: p for p in contract.get("damagedParts", [])}

    items = []
    for line in lines:
        area, part_id = line.get("area"), line.get("partId")
        chosen_supplier_id = line.get("supplierId")
        part = by_area.get(area)
        if not part:
            continue
        cand = next((c for c in part.get("candidates", []) if c["partId"] == part_id), None)
        if not cand:
            continue

        oem = cand.get("oemNumber")
        orderable = bool(cand.get("isOrderable"))
        options = options_for(oem, area)                 # all supplier options
        # the supplier the mechanic picked (or first option as a sane default)
        chosen = next((o for o in options if o["supplierId"] == chosen_supplier_id), None) \
            or (options[0] if options else None)

        items.append({
            "area": area,
            "partId": part_id,
            "displayName": cand.get("displayName") or cand.get("partName"),
            "oemNumber": oem,                            # obfuscated dataset ref
            "realOem": real_oem_for(oem),                # real number (None if unmapped)
            "isGenuineOem": True,
            "isOrderable": orderable,
            "supplier": chosen["supplier"] if chosen else None,
            "supplierId": chosen["supplierId"] if chosen else None,
            "etaDays": chosen["etaDays"] if chosen else None,
            "estPrice": chosen["estPrice"] if chosen else None,
            "inStock": chosen["inStock"] if chosen else None,
            "orderUrl": chosen["orderUrl"] if chosen else None,   # real deep-link
            "supplierOptions": options,                  # so the UI can still switch
            "qty": 1,
            "needsReview": part.get("needsReview", False),
            "reviewReasons": part.get("reviewReasons", []),
        })

    est_total = round(sum(i["estPrice"] for i in items if i["estPrice"]), 2)
    maxEta = max((i["etaDays"] for i in items if i["etaDays"]), default=None)

    return {
        "vehicle": contract.get("vehicle"),
        "plate": plate,
        "business": business,
        "items": items,
        "orderableCount": sum(1 for i in items if i["isOrderable"]),
        "totalCount": len(items),
        "estTotal": est_total,                           # estimate, not a quote
        "readyEtaDays": maxEta,
        "pricingNote": "Estimated pricing — final quote and availability confirmed with supplier.",
        "status": "draft",
    }


if __name__ == "__main__":
    contract = {
        "vehicle": {"slug": "hyundai-iload-ezu765", "make": "Hyundai", "model": "iLoad", "year": 2015},
        "damagedParts": [
            {"area": "Tailgate", "needsReview": False, "reviewReasons": [],
             "candidates": [{"partId": "tg-1", "displayName": "Tailgate Shell",
                             "oemNumber": "R04KZWHFMR:KP4Z7V0VV0WXMVET", "isOrderable": True}]},
            {"area": "Rear Emblem", "needsReview": True, "reviewReasons": ["ambiguous_area"],
             "candidates": [{"partId": "em-L", "displayName": "Tailgate Badge - Left",
                             "oemNumber": "R04KZWHFMR:JA6FFVGVV0WXMSER", "isOrderable": True}]},
        ],
    }
    lines = [
        {"area": "Tailgate", "partId": "tg-1", "supplierId": "oemdirect"},
        {"area": "Rear Emblem", "partId": "em-L"},
    ]
    business = {"name": "Cole's Panelbeating", "address": "12 Queen St, Auckland", "phone": "09 555 0100"}
    import json
    print(json.dumps(build_order(contract, lines, plate="EZU765", business=business), indent=2))
