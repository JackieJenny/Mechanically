"""
Layer 2 ranking. Uses the mechanic's transcript to reorder candidates so the
one they described sits first, and attaches a short matchReason to show why.

Key idea: a word only helps if it DISTINGUISHES the candidates in THIS area.
Words shared by every candidate (e.g. "tailgate", "badge" when all are badges)
carry no decision value and are ignored. Words that differ across candidates
(left vs right, taillight vs window) are what the transcript is matched on.
This adapts per-area instead of hardcoding "important" words.

rank(contract) -> mutated contract:
  candidates reordered (best transcript match first)
  candidate["matchReason"]: str | None    # only distinguishing matches
  part["suggestedPartId"]: str | None
  contract["suggestedRanking"] = {area: partId}
"""
from __future__ import annotations
import re
from collections import Counter

STOP = {"the", "a", "an", "and", "or", "of", "for", "to", "assembly", "assy", "part"}


def _tokens(text: str) -> list[str]:
    words = re.findall(r"[a-z0-9]+", (text or "").lower())
    return [w for w in words if w not in STOP and (len(w) > 2 or w in {"h1", "h2"})]


def rank(contract: dict) -> dict:
    transcript = contract.get("transcript")
    if not transcript:
        return contract

    t_tokens = set(_tokens(transcript))
    suggested: dict[str, str] = {}

    for part in contract.get("damagedParts", []):
        cands = part["candidates"]
        if not cands:
            part["suggestedPartId"] = None
            continue

        # words per candidate
        cand_tokens = [set(_tokens(c.get("displayName", ""))) for c in cands]

        # how many candidates contain each word
        doc_count: Counter = Counter()
        for toks in cand_tokens:
            for w in toks:
                doc_count[w] += 1

        # a word DISTINGUISHES if it's not in every candidate (and not in none)
        n = len(cands)
        distinguishing = {w for w, ct in doc_count.items() if 0 < ct < n}
        # if all candidates are identical wordwise, fall back to all words
        if not distinguishing:
            distinguishing = set(doc_count)

        for c, toks in zip(cands, cand_tokens):
            hits = sorted((toks & t_tokens) & distinguishing)
            c["_score"] = len(hits)
            c["matchReason"] = ("matches: " + ", ".join(hits)) if hits else None

        cands.sort(key=lambda c: -c["_score"])
        for c in cands:
            c.pop("_score", None)

        top = cands[0]
        if top.get("matchReason"):
            part["suggestedPartId"] = top["partId"]
            suggested[part["area"]] = top["partId"]
        else:
            part["suggestedPartId"] = None

    contract["suggestedRanking"] = suggested
    return contract
