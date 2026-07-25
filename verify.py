"""
Layer 1 verification. Takes the damagedParts list from pipeline.py and adds
flags. Kept separate so flag logic can be tuned/tested without touching fetch.

Rule of thumb: be stingy with visible warnings. Plain low-confidence only
affects sort order (pipeline already sorts). A part is `needsReview` ONLY when
there's a real "stop and look" reason: no good candidate, or ambiguity.

verify(damaged_parts) -> same list, mutated with:
  part["needsReview"]: bool          # drives the screen warning
  part["reviewReasons"]: [str]        # why, for the frontend to show
  candidate["flags"]: [str]           # already set by pipeline; may gain "ambiguous_area"
"""
from __future__ import annotations


def verify(damaged_parts: list[dict]) -> list[dict]:
    # --- pass 1: which part_ids are claimed by more than one damaged area? ---
    area_by_part: dict[str, set[str]] = {}
    for part in damaged_parts:
        for c in part["candidates"]:
            area_by_part.setdefault(c["partId"], set()).add(part["area"])
    shared = {pid for pid, areas in area_by_part.items() if len(areas) > 1}

    # --- pass 2: flag each part ---
    for part in damaged_parts:
        reasons: list[str] = []

        orderable = [c for c in part["candidates"] if c.get("isOrderable")]

        # empty / degenerate: nothing worth showing
        if not part["candidates"]:
            reasons.append("no_candidates")
        elif not orderable:
            reasons.append("no_orderable_candidate")

        # ambiguity: this area shares a part with another area
        for c in part["candidates"]:
            if c["partId"] in shared and "ambiguous_area" not in c["flags"]:
                c["flags"].append("ambiguous_area")
        if any(c["partId"] in shared for c in orderable):
            reasons.append("ambiguous_area")

        # top orderable candidate is only low-confidence -> worth a glance
        if orderable and all(c.get("confidence") == "low" for c in orderable):
            reasons.append("best_is_low_confidence")

        part["needsReview"] = bool(reasons)
        part["reviewReasons"] = reasons

    return damaged_parts
