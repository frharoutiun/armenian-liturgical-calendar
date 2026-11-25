#!/usr/bin/env python3
"""F9: the book's two EIGHT-MODE Orhnutyun series, as data (data/calendar/orhnutyun_series.json).
 * penitential (printed in the directories as «Օրհ. Ապշ. <mode> <incipit>»): «ՕՐՀՆՈՒԹԻՒՆ ՊԱՀՈՑ», one Orhnutyun per mode, pp.87-95
 * martyrs (printed as «Օրհ. Մրտ. <mode> <incipit>»): «ԿԱՆՈՆ ՄԱՐՏԻՐՈՍԱՑ» + «Օրհնութիւն՝ <n> ձայն», one per mode, pp.430-447
Series members are bounded by the HEAD hymn of each mode (the opening the printed directories name), in book order, NOT by the per-hymn mode labels
(the Գ/Դ labels inside these sections are the known mode confusion). Heads and their evidence (days in 6 printed directories 2013-2026) are listed in HEADS."""
import json, re, os, sys, collections
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
cp = json.load(open(os.path.join(ROOT, "data/calendar/canon_parts.json"), encoding="utf-8")); cs = cp["canons"]; order = cp["order"]
def sec(prefix): return next(c for c in order if c.startswith(prefix))
# (series, mode, section id prefix, index of the head hymn in the section, incipit the printed directories name)
HEADS = [
 ("penitential", "ԱՁ", "SCade37b", 0, "Հայր բազումողորմ"), ("penitential", "ԱԿ", "SCd89e5f", 0, "Ծով կենցաղոյս"), ("penitential", "ԲՁ", "SC8f50ca", 0, "Դարձո զցասումն"),
 ("penitential", "ԲԿ", "SCca17dc", 0, "Յամենայն ժամ"), ("penitential", "ԳՁ", "SC941523", 0, "Զերծո զիս"), ("penitential", "ԳԿ", "SC33e80f", 0, "Քրիստոս Աստուած"),
 ("penitential", "ԴՁ", "SC989a63", 0, "Համբառնամ"), ("penitential", "ԴԿ", "SCff7e54", 0, "Քրիստոս Աստուած"),
 ("martyrs", "ԱՁ", "SC3a146b", 0, "Ժողովեալքս"), ("martyrs", "ԱԿ", "SC3a146b", 10, "Յամենայն ժամ"), ("martyrs", "ԲՁ", "SC59f79e", 0, "Օրհնեն զքեզ"),
 ("martyrs", "ԲԿ", "SC59f79e", 11, "Շնորհեա մեզ"), ("martyrs", "ԳՁ", "SC59f79e", 24, "Զարիական"), ("martyrs", "ԳԿ", "SC59f79e", 34, "Այսօր հրեշտակաց"),
 ("martyrs", "ԴՁ", "SCe6b1e1", 0, "Այսօր յիշատակ"), ("martyrs", "ԴԿ", "SC68830d", 0, "Ի յիշատակս")]
out = {"schema": "orhnutyun-series/1", "source": "book pages (catalog canon_parts) + printed directories 2013-2026 (heads)", "series": {}}
heads_by_sec = collections.defaultdict(list)
for s, m, p, i, inc in HEADS: heads_by_sec[(s, sec(p))].append(i)
for s, m, p, i, inc in HEADS:
    cid = sec(p); hs = cs[cid]["hymns"]; nxt = [j for j in sorted(heads_by_sec[(s, cid)]) if j > i]
    end = nxt[0] if nxt else len(hs)
    mem = [h for h in hs[i:end] if h.get("part") == "orhnutyun"]
    out["series"].setdefault(s, {})[m] = {"canonId": cid, "title": re.sub(r"\s+", " ", cs[cid].get("title") or ""), "headIncipit": inc, "head": hs[i]["id"], "hymns": [h["id"] for h in mem], "pages": sorted({h["page"] for h in mem if h.get("page")})}
dest = os.path.join(ROOT, "data/calendar/orhnutyun_series.json"); json.dump(out, open(dest + ".tmp", "w", encoding="utf-8"), ensure_ascii=False, indent=1); os.replace(dest + ".tmp", dest)
for s in out["series"]:
    for m, v in out["series"][s].items(): print(s, m, len(v["hymns"]), v["pages"][:1], v["pages"][-1:], v["headIncipit"])
