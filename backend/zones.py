"""zones.py — derive a `zone` label from a part's name.

Dynamic across all 8 vehicles: no per-car hardcoding. Reads the part's
display_name / raw name and maps it to one zone in the fixed vocabulary
(see ZONE_CONTRACT.md). Returns None when a part isn't an external body area
(e.g. internal mechanical parts) — an honest "location unknown" beats a wrong
highlight.

Tuned against the real predicted part names across all 8 dataset vehicles.

Design:
  - Detect side words (front/rear, left/right), tolerant of abbreviations.
  - Resolve to the most specific BODY REGION the name supports.
  - Region context wins over decorative sub-parts: "Left Front Fender Hybrid
    Emblem" is on the fender, so it zones to the fender, not to a badge rule.
  - Front-corner items with no dedicated zone (headlamp, grille, front emblem)
    route to `front_bumper` as the front-fascia catch-all — keeps the zone
    vocabulary small for the frontend to map.
"""

from __future__ import annotations

import re

# Fixed zone vocabulary (must match ZONE_CONTRACT.md)
ZONES = {
    "front_bumper", "rear_bumper", "hood", "tailgate", "roof",
    "front_left_door", "front_right_door", "rear_left_door", "rear_right_door",
    "front_left_fender", "front_right_fender",
    "rear_left_quarter", "rear_right_quarter",
    "windshield", "rear_window", "left_mirror", "right_mirror",
}


def _has(name: str, *words: str) -> bool:
    return any(re.search(rf"\b{re.escape(w)}\b", name) for w in words)


def _lat(name: str) -> str | None:
    if _has(name, "left", "lh", "l/h", "n/s", "nearside"):
        return "left"
    if _has(name, "right", "rh", "r/h", "o/s", "offside"):
        return "right"
    return None


def _end(name: str) -> str | None:
    if _has(name, "front", "fr", "fwd"):
        return "front"
    if _has(name, "rear", "back", "rr", "tail", "gate"):
        return "rear"
    return None


# --- region resolvers -------------------------------------------------------

def _door(end, lat):
    if not lat:
        return None
    e = end or "front"
    z = f"{e}_{lat}_door"
    return z if z in ZONES else None

def _fender(end, lat):
    if lat and end in (None, "front"):
        return f"front_{lat}_fender"
    return None

def _quarter(end, lat):
    return f"rear_{lat}_quarter" if lat else None

def _bumper(end, lat):
    if end == "front":
        return "front_bumper"
    if end == "rear":
        return "rear_bumper"
    return None

def _mirror(end, lat):
    return f"{lat}_mirror" if lat else None

def _tailgate(end, lat):
    return "tailgate"

def _front_fascia(end, lat):
    return "front_bumper"

def _badge(end, lat):
    if end == "rear":
        return "tailgate"
    if end == "front":
        return "front_bumper"
    return None

def _bumper_or_fascia(end, lat):
    return _bumper(end, lat) or _front_fascia(end, lat)


# (keywords, resolver). First matching keyword group wins — order matters:
# structural regions before decorative parts.
KEYWORDS = [
    (("tailgate", "liftgate", "boot lid", "trunk lid", "hatch", "rear gate", "gate"), _tailgate),
    (("windshield", "windscreen"), lambda e, l: "windshield"),
    (("rear window", "rear glass", "backlight"), lambda e, l: "rear_window"),
    (("mirror",), _mirror),
    (("door",), _door),
    (("wheel arch", "arch flare", "fender", "wing", "guard"), _fender),
    (("quarter",), _quarter),
    (("bumper", "fascia", "grille"), _bumper_or_fascia),
    (("headlamp", "headlight"), _front_fascia),
    (("hood", "bonnet"), lambda e, l: "hood"),
    (("roof",), lambda e, l: "roof"),
    (("emblem", "badge", "nameplate", "script"), _badge),
]


def zone_for(part_name):
    """Return a zone string for a part name, or None if it can't be placed."""
    if not part_name:
        return None
    name = part_name.lower()
    end = _end(name)
    lat = _lat(name)
    for keywords, resolver in KEYWORDS:
        if any(k in name for k in keywords):
            z = resolver(end, lat)
            return z if z in ZONES else None
    return None


if __name__ == "__main__":
    names = [
        "Rear Emblem", "Rear Model Badge", "Tailgate",
        "Left Front Door", "Left Front Fender", "Left Front Wheel Arch Flare",
        "Left Front Wheel Arch Flare Clip", "Left Front Door Lower Moulding",
        "Left Front Fender Flare", "Left Front Fender Flare Clip",
        "Front Bumper Cover", "Front Bumper Reinforcement Bar",
        "Left Front Bumper Mounting Bracket", "Right Front Bumper Mounting Bracket",
        "Turbocharger Intercooler Pipe", "Rear Bumper Cover", "Rear Gate Weatherstrip",
        "Left Front Fender Bracket", "Left Front Fender Hybrid Emblem",
        "Left Front Headlamp Assembly", "Left Steering Gear Inner Tie Rod",
        "Front Bumper Clip", "Front Bumper Energy Absorber", "Front Emblem",
        "Front Grille", "Right Front Fender", "Right Front Headlamp Assembly",
    ]
    for s in names:
        print(f"{s:42} -> {zone_for(s)}")
