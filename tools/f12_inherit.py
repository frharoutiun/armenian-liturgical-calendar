#!/usr/bin/env python3
"""Round 10: the owner's inheritance model, literally, and its score.
Rules (owner): (1) a hymn the directory omits follows the hymn before it in the sequence; (2) when Harts and Metsatsutse are listed, the Voghormya and
Der Hergnits follow the HARTS, not the Metsatsutse; (3) if only the Orhnutyun is listed, everything else follows in line from the Orhnutyun.
Position inside the canon: a hymn is one place (canon id, index) in data/calendar/canon_parts.json (hymns of a canon in book order; every hymn id is in exactly
one canon). "Follows" = the first hymn of the wanted part type in the SAME canon whose index is greater than the anchor's.
Inputs: oracle (8 directory years; hymn ids resolved) and the sacredtradition.am days (openings resolved to hymn ids by normalised opening + part type + mode).
  python3 tools/f12_inherit.py --out DIR [--engine engine_before.json]
"""
import json, re, sys, collections, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D6 = '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/'
CHAIN = ['orhnutyun', 'harts', 'metsatsutse', 'voghormya', 'der_hergnits', 'mankunk', 'jashoo', 'hampartsi']
def armkey(s):
    s = re.sub(r'[^ա-և]', '', str(s or '').lower()); return s.replace('ը', '').replace('ու', 'ւ').replace('և', 'եւ')
canons = json.load(open(f'{ROOT}/data/calendar/canon_parts.json'))['canons']
try:   # round 23: the reversible catalog overlay (data/calendar/catalog_splits.json) is applied exactly as the engine applies it
    for _x in json.load(open(f'{ROOT}/data/calendar/catalog_splits.json'))['splits']:
        for _c in canons.values():
            _i = next((k for k, h in enumerate(_c['hymns']) if h['id'] == _x['hymnId']), -1)
            if _i < 0: continue
            _h = _c['hymns'][_i]; _tail = [a for a in _h['stanza_ids'] if a in _x['take_ids']] if _x.get('take_ids') else _h['stanza_ids'][-_x['take_last']:]; _nh = {**_h, **_x['new'], 'stanza_ids': _tail, 'part_basis': 'printed category', 'mode': _x['new'].get('mode', _h.get('mode'))}; 
            if not _x.get('copy'):
                _h['stanza_ids'] = [a for a in _h['stanza_ids'] if a not in _x['take_ids']] if _x.get('take_ids') else _h['stanza_ids'][:-_x['take_last']]; _h['pages'] = [_h['page']]
            _c['hymns'].insert(_i + 1, _nh); break
except Exception: pass
POS, HY, CANON_OF = {}, {}, {}
for cid, c in canons.items():
    for i, h in enumerate(c['hymns']): POS[h['id']] = (cid, i); HY[h['id']] = h; CANON_OF[h['id']] = cid
BYKEY = collections.defaultdict(list)
for hid, h in HY.items(): BYKEY[armkey(h['incipit'])[:10]].append(hid)

def follow(anchor_id, part):
    """-> (hymn id or None, reason)"""
    if anchor_id not in POS: return None, 'anchor_not_in_a_canon'
    cid, i = POS[anchor_id]; lst = canons[cid]['hymns']
    if not any(h['part'] == part for h in lst): return None, 'canon_has_no_hymn_of_that_type'
    for h in lst[i + 1:]:
        if h['part'] == part: return h['id'], 'ok'
    return None, 'none_after_anchor'

def rule2_anchor(part, printed, order):
    """anchor for `part` given the dict of printed/predicted {part: id}; rule 2 for voghormya / der_hergnits"""
    if part in ('voghormya', 'der_hergnits') and 'harts' in printed: return printed['harts'], 'harts'
    prev = [p for p in order if p in printed and CHAIN.index(p) < CHAIN.index(part)]
    return (printed[prev[-1]], prev[-1]) if prev else (None, None)

def okey(inc): return armkey(inc)[:7]

# ---- inputs
def oracle_days():
    o = json.load(open(D6 + 'directories_v4/oracle.json'))['days']; out = {}
    for d, v in o.items():
        parts = {}
        for p in CHAIN:
            t = (v.get('parts') or {}).get(p)
            if not t: continue
            rs = t.get('resolution') or {}; cands = [c['hymn_id'] for c in rs.get('candidates', [])]
            if rs.get('status') in ('resolved', 'page_only') and rs.get('hymn_id'): ids, pages = [rs['hymn_id']], rs.get('pages') or [rs.get('page')]
            elif rs.get('status') == 'ambiguous' and cands: ids, pages = cands, [c['page'] for c in rs['candidates']]
            else: continue
            parts[p] = {'ids': ids, 'pages': pages, 'inc': t.get('incipit_text') or '', 'mode': t.get('mode')}
        out[d] = {'year': v['year'], 'parts': parts}
    return out
def st_days():
    p = json.load(open(D6 + 'reference/sacredtradition_cache/parsed_round9.json')); out = {}
    for d, v in p.items():
        parts = {}
        for q, t in v.items():
            if q not in CHAIN or not t.get('opening'): continue
            k = armkey(t['opening'])[:10]; ids = [h for h in BYKEY.get(k, []) if HY[h]['part'] == q or (q == 'harts' and HY[h]['part'] in ('harts',))]
            m = [h for h in ids if HY[h].get('mode') == t.get('mode')]
            ids = m or ids
            if not ids: continue
            parts[q] = {'ids': ids, 'pages': sorted({HY[h]['page'] for h in ids}), 'inc': t['opening'], 'mode': t.get('mode'), 'tag': t.get('tag')}
        out[d] = {'year': 2026, 'parts': parts}
    return out

def anchor_ids(entry):
    """one anchor id for a printed entry: the candidate list must sit in ONE canon, else skip"""
    ids = [i for i in entry['ids'] if i in POS]
    if not ids: return None
    return ids[0] if len({CANON_OF[i] for i in ids}) == 1 else None

def judge(pred_id, truth):
    if pred_id is None: return 'none'
    if pred_id in truth['ids'] or HY[pred_id]['page'] in truth['pages']: return 'strict'
    if truth['inc'] and len(okey(truth['inc'])) >= 5 and okey(HY[pred_id]['incipit']) == okey(truth['inc']): return 'loose'
    return 'wrong'

def run(days, label, scen):
    rows = []
    for d, v in days.items():
        P = v['parts']
        if scen == 'printed':      # every printed part predicted from the nearest earlier printed part (rule 1), rule 2 for voghormya / der_hergnits
            for p in CHAIN[1:]:
                if p not in P: continue
                avail = {q: anchor_ids(P[q]) for q in P if CHAIN.index(q) < CHAIN.index(p) and anchor_ids(P[q])}
                a, via = rule2_anchor(p, avail, CHAIN)
                if a is None: continue
                pid, why = follow(a, p); rows.append((d, label, scen, p, via, pid, why, judge(pid, P[p])))
        elif scen in ('S1', 'S2', 'S3'):
            given = {'S1': ['harts'], 'S2': ['orhnutyun'], 'S3': ['harts', 'metsatsutse']}[scen]
            if any(g not in P or not anchor_ids(P[g]) for g in given): continue
            known = {g: anchor_ids(P[g]) for g in given}
            for p in ['harts', 'metsatsutse', 'voghormya', 'der_hergnits', 'mankunk']:
                if p in given or p not in P: continue
                a, via = rule2_anchor(p, known, CHAIN) if scen != 'S3x' else (None, None)
                if a is None: continue
                pid, why = follow(a, p); rows.append((d, label, scen, p, via, pid, why, judge(pid, P[p])))
                if pid: known[p] = pid
        elif scen == 'S3m':     # rule 2 tested the other way: voghormya / der_hergnits anchored on the METSATSUTSE
            if 'harts' not in P or 'metsatsutse' not in P or not anchor_ids(P['metsatsutse']): continue
            m = anchor_ids(P['metsatsutse'])
            for p in ('voghormya', 'der_hergnits'):
                if p in P: pid, why = follow(m, p); rows.append((d, label, scen, p, 'metsatsutse', pid, why, judge(pid, P[p])))
    return rows

if __name__ == '__main__':
    out = sys.argv[sys.argv.index('--out') + 1]; os.makedirs(out, exist_ok=True)
    O, S = oracle_days(), st_days()
    rows = run(O, 'oracle', 'printed') + run(S, 'st', 'printed')
    for sc in ('S1', 'S2', 'S3', 'S3m'): rows += run(S, 'st', sc)
    # rule 2 on directory days where the metsatsutse is printed
    rows += run(O, 'oracle', 'S3m')
    json.dump(rows, open(f'{out}/inherit_rows.json', 'w'), ensure_ascii=False)
    tab = collections.defaultdict(collections.Counter)
    for d, lab, sc, p, via, pid, why, j in rows: tab[(lab, sc, p, via)][j] += 1
    print('src     scenario part           anchor        n   strict  loose(+strict)  none  wrong')
    for k in sorted(tab):
        c = tab[k]; n = sum(c.values()); s = c['strict']; l = s + c['loose']
        print(f'{k[0]:7} {k[1]:8} {k[2]:12} {str(k[3]):12} {n:5} {100*s/n:6.1f}% {100*l/n:6.1f}%   {c["none"]:4} {c["wrong"]:4}')
