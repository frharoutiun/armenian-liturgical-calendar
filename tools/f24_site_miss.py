#!/usr/bin/env python3
"""Round 19: classify every miss of the engine against the 2026 same-year site days (F13_site_days_v2.json v1_days).
A = same hymn, spelling/OCR only (site opening vs engine hymn incipit); B = same hymn but mode glyph pair (Գ/Դ, Ձ/Կ, Ա/Բ);
C/D/E are assigned by hand-reviewed rules in F24_review.json (key 'day|part') after this script lists them.
  python3 tools/f24_site_miss.py engine.json OUT_rows.json"""
import json, sys, os, difflib, collections
sys.path.insert(0, os.path.dirname(__file__))
from f12_inherit import *
V2 = json.load(open(D6 + 'site_build/F13_site_days_v2.json')); E = json.load(open(sys.argv[1]))
PARTS = ['orhnutyun', 'harts', 'metsatsutse', 'voghormya', 'der_hergnits', 'mankunk', 'hampartsi']
PAIRS = ({'Գ', 'Դ'}, {'Ձ', 'Կ'}, {'Ա', 'Բ'})
def glyph_conf(a, b):
    if not a or not b or a == b: return False
    if len(a) != len(b): return False
    d = [(x, y) for x, y in zip(a, b) if x != y]
    return all({x, y} in PAIRS for x, y in d)
def sim(site_open, inc):
    a = armkey(site_open); b = armkey(inc); n = min(len(a), len(b), 28)
    return difflib.SequenceMatcher(None, a[:n], b[:n]).ratio() if n >= 6 else 0
def same_old(t, hid): return hid in t['ids'] or HY.get(hid, {}).get('page') in t['pages'] or bool(t['inc'] and armkey(t['inc'])[:7] == armkey(HY[hid]['incipit'])[:7])
rows = []; tot = collections.Counter()
for d, v in sorted(V2['v1_days'].items()):
    seen = set()
    for x in v['parts']:
        p = x['part']
        if p not in PARTS or not x.get('resolved') or p in seen: continue
        seen.add(p); tot[p] += 1
        ids = {r['id'] for r in x['resolved']}; pages = {r['page'] for r in x['resolved']}
        t = {'ids': ids, 'pages': pages, 'inc': x.get('opening', '')}
        e = (E.get(d) or {}).get('parts', {}).get(p)
        if e and same_old(t, e['id']): continue
        row = {'date': d, 'weekday': v['weekday'], 'part': p, 'site_tag': x['tag'], 'site_mode': x.get('mode'), 'site_series': x.get('series'), 'site_opening': x.get('opening'),
               'site_candidates': [{'id': r['id'], 'page': r['page'], 'mode': r['mode'], 'incipit': r['incipit'], 'canon': r['canon']} for r in x['resolved']],
               'engine': ({'id': e['id'], 'page': e['page'], 'mode': e['mode'], 'incipit': e['inc'], 'canon': CANON_OF.get(e['id']), 'src': e.get('src'), 'basis': (e.get('basis') or '')[:140]} if e else None),
               'day_name': (E.get(d) or {}).get('name'), 'day_mode': (E.get(d) or {}).get('mode')}
        if not e: row['auto'] = 'E'; row['auto_why'] = 'engine has no hymn'
        else:
            s = sim(x.get('opening', ''), e['inc']); row['opening_similarity'] = round(s, 2)
            cm = [r['mode'] for r in x['resolved']]
            if s >= 0.8:
                row['auto'] = 'B' if (x.get('mode') and e['mode'] != x.get('mode') and glyph_conf(e['mode'], x.get('mode'))) else 'A'
                row['auto_why'] = f'site opening vs engine incipit similarity {s:.2f}'
            else: row['auto'] = None
        rows.append(row)
json.dump({'totals': dict(tot), 'rows': rows}, open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
c = collections.Counter((r['part'], r['auto']) for r in rows); print(len(rows), 'misses'); print(sorted(c.items(), key=str)); print(dict(tot))

# ---- classification (second pass) ------------------------------------------------------------------------------------------------------------
def contain(a, b):
    a = armkey(a); b = armkey(b)
    if not a or not b: return 0, 0
    s, l = (a, b) if len(a) <= len(b) else (b, a)
    m = difflib.SequenceMatcher(None, s, l).find_longest_match(0, len(s), 0, len(l)); return m.size / len(s), len(s)
def oracle2026():
    sys.argv_bak = sys.argv; return oracle_days()
O = oracle_days()
def dir_entry(d, p):
    od = O[d]['parts']
    if od.get(p): return od[p], p
    if p in ('metsatsutse', 'voghormya', 'der_hergnits', 'der_hergnits') and od.get('harts'): return od['harts'], 'harts'
    return None, None
def same_dir(t, hid): return hid in t['ids'] or HY.get(hid, {}).get('page') in t['pages'] or bool(t['inc'] and armkey(t['inc'])[:7] == armkey(HY[hid]['incipit'])[:7])
def site_part(d, p):
    for x in V2['v1_days'][d]['parts']:
        if x['part'] == p and x.get('resolved'): return x
MANUAL = {   # (date, part): (class, reason) - only for conflicts documented in earlier rounds (CLAUDE.md open items, F10_REPORT sections 51-53)
    ('2026-01-13', 'harts'): ('D', 'Octave-8 of the Nativity: the printed editions disagree on the Harts (documented edition conflict, F10_REPORT round 16); engine follows the situation rule learned from the directories (4 of 4 comparable years)'),
    ('2026-08-15', 'harts'): ('D', 'Shoghakat: the editions disagree on the Harts (documented edition conflict, round 16); the engine follows the Tonatsoyts-named Harts (hador1 #237)'),
}
def classify(r):
    d, p, e = r['date'], r['part'], r['engine']; ev = {}
    if (d, p) in MANUAL: c, why = MANUAL[(d, p)]; return c, why, {'manual': True}
    sp_h = site_part(d, 'harts'); eh = (E.get(d) or {}).get('parts', {}).get('harts')
    harts_ok = bool(sp_h and eh and same_old({'ids': {c['id'] for c in sp_h['resolved']}, 'pages': {c['page'] for c in sp_h['resolved']}, 'inc': sp_h.get('opening', '')}, eh['id']))
    de, dsrc = dir_entry(d, p); ev['directory_2026'] = ({'part': dsrc, 'mode': de['mode'], 'incipit': de['inc'], 'pages': de['pages']} if de else None)
    ev['harts_agrees'] = harts_ok
    sc = r['site_candidates']; ecanon = r['engine'] and r['engine']['canon']
    hc = {c['canon'] for c in sp_h['resolved']} if sp_h else set()
    ev['site_hymn_in_site_harts_canon'] = any(c['canon'] in hc for c in sc)
    ev['engine_hymn_in_engine_harts_canon'] = bool(e and eh and CANON_OF.get(eh['id']) == ecanon)
    if not e: return 'E', 'engine has no hymn for this part; cannot compare', ev
    cs, n = contain(r['site_opening'], e['incipit'])
    mode_eq = e['mode'] == r['site_mode']; gl = glyph_conf(e['mode'], r['site_mode'])
    ev['containment'] = round(cs, 2)
    if cs >= 0.9 and n >= 14 and (mode_eq or gl):
        return ('A' if mode_eq else 'B'), f"engine incipit «{e['incipit']}» is contained in the site opening (spelling/OCR/wrapped-cue difference; the site's own candidate list misses it)", ev
    if mode_eq and r['site_series'] and sp_h and sp_h.get('series') == r['site_series'] and harts_ok and cs >= 0.6 and p in ('voghormya', 'der_hergnits', 'metsatsutse'):
        return 'A', f"same mode and series as the Harts, opening text overlaps ({cs:.2f})", ev
    if p == 'harts' or dsrc == p:                       # directory comparison
        if de:
            ee = same_dir(de, e['id']); se = any(same_dir(de, c['id']) for c in sc)
            ev['engine_eq_directory'] = ee; ev['site_eq_directory'] = se
            if se and not ee: return 'C', '2026 directory prints the site hymn; engine differs from both', ev
            if ee and not se: return 'D', 'engine agrees with the 2026 directory; the site differs', ev
            if not ee and not se: return 'E', 'site, engine and 2026 directory all differ', ev
    else:
        if p in ('metsatsutse', 'voghormya', 'der_hergnits') and (de or harts_ok):   # directory prints the Harts only: V/DH/Mets follow it
            if harts_ok and p == 'metsatsutse' and len({c['canon'] for c in sc}) > 3: return 'E', 'the site opening is the refrain common to many Metsatsutse hymns; its candidates span more than three canons, so the hymn cannot be identified', ev
            if harts_ok:
                if ev['site_hymn_in_site_harts_canon'] and not ev['engine_hymn_in_engine_harts_canon']: return 'C', "Harts agrees; the site hymn is in the Harts's canon (owner rule 2: Voghormya/Der Hergnits/Metsatsutse follow the Harts), the engine's is not", ev
                if ev['engine_hymn_in_engine_harts_canon'] and not ev['site_hymn_in_site_harts_canon']: return 'D', "Harts agrees; the engine hymn follows the Harts's canon, the site hymn does not", ev
                return 'E', 'Harts agrees; neither or both hymns follow the Harts canon', ev
            else:
                dh = same_dir(de, eh['id']) if eh else False; sh = any(same_dir(de, c['id']) for c in sp_h['resolved']) if sp_h else False
                if sh and not dh: return ('C' if ev['site_hymn_in_site_harts_canon'] else 'E'), "consequence of the Harts: the 2026 directory's Harts is the site's, not the engine's", ev
                if dh and not sh: return 'D', "the 2026 directory's Harts is the engine's; the site's Harts differs", ev
    return 'E', 'no 2026 directory entry; no Hador or series evidence available to decide', ev
if __name__ == '__main__':
    out = []
    for r in rows:
        c, why, ev = classify(r); r['class'] = c; r['why'] = why; r['evidence'] = ev; out.append(r)
    cnt = collections.defaultdict(collections.Counter)
    for r in out: cnt[r['part']][r['class']] += 1
    json.dump({'protocol': 'engine HEAD vs F13_site_days_v2 v1_days (72 days, 62 with the parts below); no training involved', 'totals': dict(tot), 'counts': {p: dict(v) for p, v in cnt.items()}, 'rows': out}, open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
    for p in PARTS: print(p.ljust(13), dict(cnt[p]), 'of', tot[p])
