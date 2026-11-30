#!/usr/bin/env python3
"""Round 4 public wording: the word 'chant' must not surface publicly (owner ruling: use Psalm / Mesedi / Alleluia). Rewrites the free-text string values of
data/calendar/chants_layer.json that can show in tooltips; identifiers, schema ids, file names and method tokens (underscores) are left alone.
Idempotent; one read-modify-write with an atomic replace.   python3 tools/public_wording_layer.py"""
import json, os, re, sys
P = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "calendar", "chants_layer.json")
MAP = [(r"\ba real chant\b", "a real Psalm or Alleluia verse"), (r"\ba scriptural chant\b", "a scriptural Psalm or Alleluia verse"), (r"\bas a chant verse\b", "as an Alleluia verse"),
       (r"\bAlleluia chant\b", "Alleluia verse"), (r"\bthe chant's label\b", "the item's label"), (r"\bfirst chant\b", "first item"), (r"\bsecond chant\b", "second item"),
       (r"\bcurrent chant order\b", "current order"), (r"\bchants\b", "items"), (r"\bchant\b", "item")]
def fix(s):
    if "chant" not in s.lower(): return s
    s = re.sub(r"\(chants_layer ", "(layer entry ", s)
    if s.lower().count("chant") == len(re.findall(r"chants?_|_chants?", s.lower())): return s   # only token-like uses
    if re.fullmatch(r"[\w./+:\-]+", s): return s          # a token / schema id / file name
    for a, b in MAP: s = re.sub(a, b, s, flags=re.I)
    return s
def walk(o):
    if isinstance(o, dict): return {k: walk(v) for k, v in o.items()}
    if isinstance(o, list): return [walk(v) for v in o]
    return fix(o) if isinstance(o, str) else o
d = json.load(open(P, encoding="utf-8")); n = walk(d)
if json.dumps(n, sort_keys=True) != json.dumps(d, sort_keys=True):
    # re-read right before writing (the integrator also edits this file via pipeline/s174)
    d2 = json.load(open(P, encoding="utf-8")); n = walk(d2)
    with open(P + ".tmp", "w", encoding="utf-8") as f: json.dump(n, f, ensure_ascii=False, indent=1)
    os.replace(P + ".tmp", P); print("rewritten")
else: print("nothing to change")
