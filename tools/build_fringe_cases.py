#!/usr/bin/env python3
"""Fringe-case register (rounds 2-5). Spec: data/review/fringe_cases_spec.json (append entries there) ->
  data/review/fringe_cases.json        (site data, fetched by calendar.js for the revealable 'Why this ...' notes)
  review/fringe-cases.html              (unlisted review page: not in nav, sitemap or search index; no licensed text)
  DATA output/site_build/j2/FRINGE_CASES.md
Never feeds the ACHR feed or the achr-chants contract. Public wording: no 'chant' in the text fields (internal file names are only in the JSON/MD).
    python3 tools/build_fringe_cases.py"""
import json, os, re, html, datetime, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(os.path.dirname(ROOT), "06 - Donatsooyts Digitization", "output", "site_build", "j2", "FRINGE_CASES.md")
spec = json.load(open(os.path.join(ROOT, "data", "review", "fringe_cases_spec.json"), encoding="utf-8"))["entries"]
REQ = ("id", "cls", "title", "match", "why", "sources", "decision", "reason", "implementing_files", "how_to_undo", "round")
ids = set()
for e in spec:
    for k in REQ: assert k in e, (e.get("id"), k)
    assert e["id"] not in ids, e["id"]; ids.add(e["id"])
    for k in ("title", "why", "decision", "reason"): assert not re.search(r"chant", e[k], re.I), (e["id"], k)
    assert not re.search(r"NRSV", json.dumps(e["sources"]) + e["why"] + e["decision"]) or "nrsv_alterations" in json.dumps(e["sources"]), e["id"]
def atomic(p, s):
    os.makedirs(os.path.dirname(p), exist_ok=True); open(p + ".tmp", "w", encoding="utf-8").write(s); os.replace(p + ".tmp", p)
atomic(os.path.join(ROOT, "data", "review", "fringe_cases.json"), json.dumps({"schema": "fringe-cases/1.0", "generated": datetime.datetime.now().isoformat(timespec="seconds"), "entries": spec}, ensure_ascii=False, indent=1))
def src(s): return "; ".join("%s%s" % (x["file"], (" (" + x["pages"] + ")") if x.get("pages") else "") + ((", " + x["book"]) if x.get("book") else "") for x in s)
rows = []
for e in spec:
    rows.append('<section id="%s"><h2>%s <small>%s &middot; round %s &middot; %s</small></h2><p>%s</p><dl><dt>Sources</dt><dd>%s</dd><dt>Decision</dt><dd>%s</dd><dt>Reason</dt><dd>%s</dd></dl></section>' % (
        html.escape(e["id"]), html.escape(e["title"]), html.escape(e["id"]), html.escape(str(e["round"])), html.escape(e.get("status", "applied")), html.escape(e["why"]), html.escape(src(e["sources"])), html.escape(e["decision"]), html.escape(e["reason"])))
page = """<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Review notes</title>
<style>:root{--bg:#fff;--fg:#222;--mut:#666;--line:#ddd}@media (prefers-color-scheme:dark){:root{--bg:#161616;--fg:#e6e6e6;--mut:#999;--line:#333}}body{background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,sans-serif;margin:0;padding:16px;max-width:860px;margin-inline:auto}h1{font-size:1.3rem}h2{font-size:1.05rem;margin-bottom:.2rem}h2 small{color:var(--mut);font-weight:400}section{border-top:1px solid var(--line);padding:.6rem 0}dt{font-weight:600;color:var(--mut);font-size:.85rem}dd{margin:0 0 .4rem}</style></head><body>
<h1>Review notes: decisions on unusual days</h1><p style="color:var(--mut)">An unlisted page for reviewers. It records, for each unusual decision, the sources consulted, what was decided and why. It holds no licensed scripture text.</p>
""" + "\n".join(rows) + "\n</body></html>\n"
atomic(os.path.join(ROOT, "review", "fringe-cases.html"), page)
md = ["# Fringe-case register (rounds 2-5)", "", "Generated %s from SITE data/review/fringe_cases_spec.json by tools/build_fringe_cases.py. Site-only (never in the feed). No licensed text." % datetime.date.today().isoformat(), ""]
for e in spec:
    md += ["## %s: %s" % (e["id"], e["title"]), "- class: %s; round %s; status %s; match: `%s`" % (e["cls"], e["round"], e.get("status", "applied"), json.dumps(e["match"], ensure_ascii=False)), "- why: " + e["why"], "- sources: " + src(e["sources"]), "- decision: " + e["decision"], "- reason: " + e["reason"], "- implemented in: " + e["implementing_files"], "- undo: " + e["how_to_undo"], ""]
atomic(DATA, "\n".join(md)); print(len(spec), "entries")
