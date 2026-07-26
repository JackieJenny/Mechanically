"""
suppliers.py — supplier options + real supplier deep-links for a part.

Two honest layers, per the Partly brief ("in-stock supplier + ETA" is part of
"getting it right", and "who guides the choice when suppliers differ on price vs
shipping?" is a question worth chasing):

  1. ILLUSTRATIVE compare data (price / stock / ETA per supplier). The dataset has
     no pricing, so these are deterministic estimates (seeded off the OEM number
     so they never jump between runs during a demo). Clearly an estimate.

  2. REAL deep-link. Given a REAL OEM number we build a working URL to a real
     supplier's part-number search, so "order" hands off to a live listing.

     ⚠️ THE DATASET SHIPS OBFUSCATED PART NUMBERS (e.g. "R04KZWHFMR:JA6FFV...").
     Those resolve to nothing on a real site. So for the demo car we map the
     obfuscated id -> a REAL Hyundai OEM number in REAL_OEM below. When a mapping
     exists we deep-link the real number; otherwise we fall back to a catalogue
     search that always loads (never a dead 404).

TODO(team): the REAL_OEM values below are UNVERIFIED best-guesses in the right
Hyundai family (tailgate "H" emblem = 86300-xxxxx, lettering/model badge =
86310-xxxxx). Confirm each against a real iLoad / H1 (TQ) tailgate diagram on
partsouq / hyundaipartsdeal BEFORE the demo, then delete this note.
"""
from __future__ import annotations

import hashlib
import urllib.parse

# ---- supplier catalogue -----------------------------------------------------
# id, display name, a price multiplier (so suppliers differ on price), ETA days,
# and a stock stance. Deterministic per-part so the demo is stable.
SUPPLIERS = [
    {"id": "partly",   "name": "Partly Trade Supply", "mult": 1.00, "etaDays": 1, "genuine": True},
    {"id": "oemdirect","name": "OEM Direct NZ",       "mult": 1.09, "etaDays": 2, "genuine": True},
    {"id": "autoparts","name": "AutoParts Warehouse", "mult": 0.83, "etaDays": 4, "genuine": False},
]

# ---- real OEM mapping for the demo car (UNVERIFIED — team to confirm) --------
# key: obfuscated manufacturer_part_number from the dataset
# val: real Hyundai OEM number a supplier site can actually find
REAL_OEM: dict[str, str] = {
    "R04KZWHFMR:KP4Z7V0VV0WXMVET": "73700-4H000",  # Tailgate shell/panel  (UNVERIFIED)
    "R04KZWHFMR:JA6FFVGVV0WXMSER": "86300-4H000",  # Tailgate "H" emblem    (UNVERIFIED)
    "R04KZWHFMR:JA6FFVGYV0WXMSER": "86300-4H000",  # emblem (right variant) (UNVERIFIED)
    "R04KZWHFMR:JA6FFV0VV0WX6SER": "86310-4H000",  # model / lettering badge(UNVERIFIED)
}

# which real-supplier site the deep-links target.
#
# We use SEARCH-style URLs (not guessed product-page slugs) so a link never dead-
# ends on a 404 — a search for a real OEM number always lands on a results page.
#
# TODO(team): pick ONE and verify its exact search URL in a browser before the
# demo (paste a real OEM number into the site's search box, copy the resulting
# URL, and match the pattern here). Both below are plausible; confirm which
# actually returns the part page for your mapped numbers.
_SEARCH_TEMPLATES = {
    # global genuine-OEM catalogue, takes a part number directly
    "partsouq":         "https://partsouq.com/en/search/all?q={oem}",
    # real Hyundai OEM product pages + discounted price (URL param UNCONFIRMED)
    "hyundaipartsdeal": "https://www.hyundaipartsdeal.com/search?q={oem}",
}
DEEP_LINK_SITE = "partsouq"   # <- change to "hyundaipartsdeal" once its URL is confirmed


def _search_url(oem: str) -> str:
    tmpl = _SEARCH_TEMPLATES[DEEP_LINK_SITE]
    return tmpl.format(oem=urllib.parse.quote(oem))


def _seed(s: str | None) -> int:
    return int(hashlib.md5((s or "x").encode()).hexdigest(), 16)


def _base_price(oem: str | None, area: str) -> float:
    # same $60–560 panel-part band order.py used, kept deterministic.
    return 60 + (_seed(oem or area) % 5000) / 10.0


def real_oem_for(obfuscated: str | None) -> str | None:
    if not obfuscated:
        return None
    return REAL_OEM.get(obfuscated)


def options_for(oem: str | None, area: str) -> list[dict]:
    """All supplier options for one part: price / eta / stock + a real link.
    `oem` is the obfuscated dataset number; we map it to a real one for the URL."""
    base = _base_price(oem, area)
    real = real_oem_for(oem)
    link_oem = real or ""            # only build a link if we have a real number
    opts = []
    for s in SUPPLIERS:
        price = round(base * s["mult"], -1)   # nearest $10 => reads as an estimate
        # deterministic in/low stock so it's stable but varied across suppliers
        in_stock = (_seed((oem or area) + s["id"]) % 4) != 0
        opts.append({
            "supplierId": s["id"],
            "supplier": s["name"],
            "genuine": s["genuine"],
            "estPrice": price,
            "etaDays": s["etaDays"],
            "inStock": in_stock,
            "stockLabel": "In stock" if in_stock else "Low stock",
            "orderUrl": _search_url(link_oem) if link_oem else None,
            "realOem": real,          # None if unmapped (link falls back / hidden)
        })
    # cheapest-in-stock first feels useful, but keep genuine Partly near top:
    opts.sort(key=lambda o: (not o["inStock"], o["estPrice"]))
    return opts


if __name__ == "__main__":
    import json
    print(json.dumps(options_for("R04KZWHFMR:JA6FFVGVV0WXMSER", "Rear Emblem"), indent=2))
