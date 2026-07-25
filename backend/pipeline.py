"""
A's pipeline. Slug in -> frontend contract JSON out.

Takes a vehicle's AI prediction, resolves every candidate part against the
catalogue, attaches orderable data + diagram hotspots, and flags anything
suspect (Layer 1 verification). Leaves transcript / suggestedRanking null for B.

Run:  python pipeline.py hyundai-iload-ezu765
      python pipeline.py hyundai-iload-ezu765 > contract.json
"""
from __future__ import annotations

import json
import sys
import urllib.request

from verify import verify
from zones import zone_for

import os
BASE = os.environ.get("DATASET_URL", "http://localhost:8420")
# public URL for images the phone will load (defaults to BASE)
PUBLIC_BASE = os.environ.get("PUBLIC_DATASET_URL", BASE)


def get(path: str) -> dict:
    with urllib.request.urlopen(f"{BASE}{path}") as r:
        return json.load(r)


def build_contract(slug: str) -> dict:
    vehicles = {v["slug"]: v for v in get("/vehicles")}
    if slug not in vehicles:
        raise SystemExit(f"unknown slug: {slug}")
    v = vehicles[slug]

    pred = get(f"/vehicles/{slug}/predictions")
    asm = get(f"/vehicles/{slug}/assemblies")["assemblies"]

    raw = pred["oem_parts"]["completed"]["data"]["oem_parts"]

    damaged_parts = []
    for group in raw:
        candidates = []
        for c in group.get("associated_oem_parts", []):
            pid = c["part_id"]
            record = asm.get(pid)  # resolve against catalogue

            flags = []
            if record is None:
                flags.append("unresolved")            # AI pointed at a part not in catalogue
            elif not record.get("is_orderable"):
                flags.append("not_orderable")
            if c.get("confidence") == "low":
                flags.append("low_confidence")

            candidates.append({
                "partId": pid,
                "partName": c.get("part_name"),
                "confidence": c.get("confidence"),
                "diagramId": c.get("diagram_id"),
                "diagramName": c.get("diagram_name"),
                "displayName": record.get("display_name") if record else None,
                "oemNumber": record.get("manufacturer_part_number") if record else None,
                "isOrderable": record.get("is_orderable") if record else False,
                "hotspot": record.get("hotspot") if record else None,
                "diagramImageUrl": f"{PUBLIC_BASE}/vehicles/{slug}/diagrams/{c.get('diagram_id')}/image",
                "flags": flags,
            })

        # sort candidates: high confidence + orderable first
        candidates.sort(key=lambda x: (x["confidence"] != "high", not x["isOrderable"]))

        damaged_parts.append({
            "area": group.get("raw_part_name"),
            "zone": zone_for(group.get("raw_part_name")),
            "damageReason": group.get("damage_reason"),
            "severity": group.get("severity"),
            "action": group.get("recommended_action"),
            "candidates": candidates,
        })

    damaged_parts = verify(damaged_parts)  # Layer 1 flags

    summary = (pred.get("raw_parts", {}).get("completed", {})
                   .get("data", {}).get("vehicle_damage_summary"))

    return {
        "vehicle": {
            "slug": slug, "make": v.get("make"),
            "model": v.get("model"), "year": v.get("year"),
        },
        "summary": summary,
        "damagedParts": damaged_parts,
        "transcript": None,          # B fills
        "suggestedRanking": None,    # B fills
    }


if __name__ == "__main__":
    slug = sys.argv[1] if len(sys.argv) > 1 else "hyundai-iload-ezu765"
    print(json.dumps(build_contract(slug), indent=2))
