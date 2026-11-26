#!/usr/bin/env python3
"""Round 20: exhaustive audit of every Hador 2 (Taregir) row. python3 tools/f25_audit_h2.py dump.json OUT.json
For every row (all tables, all rows) and every audited civil date that the row falls on (8 directory years + 2026-2030; the table of the year comes from the engine) it records: applied by the engine; engine output equals the row's hymn;
directory print equals it; tone and fast comparison; annotation / link rules that consume the row."""
import json, sys, os, collections, re
sys.path.insert(0, os.path.dirname(__file__)); sys.argv_ = sys.argv; sys.argv = ['x', '/dev/null']
from f12_inherit import *
sys.argv = sys.argv_
D = json.load(open(sys.argv[1])); T = json.load(open(os.path.join(ROOT, 'engine/calgen/rulebook/hador2.json')))['tables']
LINKS = json.load(open(os.path.join(ROOT, 'engine/calgen/rulebook/row_links.json')))['links']
raw = json.load(open(D6 + 'directories_v4/oracle.json'))['days']; O = oracle_days()
link_by_row = collections.defaultdict(list)
for l in LINKS:
    if l.get('source', {}).get('row'): link_by_row[l['source']['row']].append(l['rule'])
def part_of(t):
    t = t or ''
    if t.startswith('Հարց') or t == 'Հարց': return 'harts'
    if t.startswith('Համբարձի'): return 'hampartsi'
    if t.startswith('Մանկունք') or t.startswith('Առաւօտեան'): return 'mankunk'
    if t.startswith('Ճաշու'): return 'jashoo'
    if t.startswith('Տէր յերկնից') or t.startswith('Օրհնութիւն'): return 'orhnutyun'
    return 'other'
def same_h(res, h):   # res = {'id','page','inc'}, h = hymn dict of the engine/oracle
    if not res or not h: return None
    return h.get('id') == res['id'] or h.get('page') == res['page'] or (armkey(h.get('inc', ''))[:7] == armkey(res.get('inc', ''))[:7] and len(armkey(res.get('inc', ''))) >= 5)
def dir_same(res, op):
    if not op or not res: return None
    return res['id'] in op['ids'] or res['page'] in op['pages'] or (op['inc'] and armkey(op['inc'])[:7] == armkey(res['inc'])[:7])
def norm_mode(m):
    m = (m or '').upper().replace(' ', '')
    return m if len(m) == 2 else ''
def cands_of(h, pt):
    k = armkey(h.get('incipit', ''));
    if len(k) < 4: return []
    n = min(len(k), 12); out = []
    for hid, x in HY.items():
        if pt not in ('other',) and x['part'] != pt and not (pt == 'harts' and x['part'] == 'harts'): continue
        if armkey(x['incipit'])[:n] == k[:n]: out.append(hid)
    m = norm_mode(h.get('mode'))
    mm = [i for i in out if norm_mode(HY[i].get('mode')) == m] if m else out
    return mm or out
def rule_of(basis):
    m = re.search(r'rule (R-[A-Z0-9-]+)', basis or ''); return m.group(1) if m else None
BYT = collections.defaultdict(dict)
for iso, v in D.items():
    if 'table' in v and 'error' not in v: BYT[v['table']][iso] = v
rows_out = []; nrows = 0
for tb in T:
    for r in tb['rows']:
        nrows += 1; obs = []
        for y in range(2000, 2101):
            iso = f"{y}-{r['m']:02d}-{r['d']:02d}"; v = BYT[tb['id']].get(iso)
            if not v: continue
            ob = {'date': iso, 'year': y, 'applied': r['id'] in v['rows'], 'audited_set': 'directory+2026-2030' if y in (2013, 2015, 2016, 2017, 2019, 2020, 2022, 2026, 2027, 2028, 2029, 2030) else 'extended 2000-2100', 'dir_year': y in (2013, 2015, 2016, 2017, 2019, 2020, 2022, 2026), 'engine_mode': v['mode'], 'tone_eq': (v['mode'] == r['tone']) if r['tone'] else None,
                  'dir_mode': raw[iso]['printed_mode'] if iso in raw else None, 'engine_fast': v['fast'], 'ann': [a['rule'] for a in v['ann'] if a['row'] == r['id']]}
            ob['dir_tone_eq'] = (ob['dir_mode'] == r['tone']) if ob['dir_mode'] and r['tone'] else None
            hs = []
            for h in r['hymns']:
                h = h if isinstance(h, dict) else {'type': '', 'incipit': h, 'mode': ''}
                pt = part_of(h.get('type'))
                ents = [e for e in v['hymns'] if f"hador2 {r['id']}" in e['source'] and armkey(e['inc'] or '')[:6] == armkey(h['incipit'])[:6]]
                res = next((e['res'] for e in ents if e['res']), None)
                ep = v['parts'].get(pt)
                cands = cands_of(h, pt); ee = None
                if ep and cands: ee = ep['id'] in cands or any(armkey(ep['inc'])[:8] == armkey(HY[c]['incipit'])[:8] for c in cands)
                eq = ee if ee is not None else (same_h(res, ep) if res else None)
                op = (O.get(iso) or {}).get('parts', {}).get(pt) if ob['dir_year'] else None
                hs.append({'type': h.get('type'), 'part': pt, 'incipit': h['incipit'], 'mode': h.get('mode'), 'resolved': res, 'status': ents[0]['status'] if ents else None, 'engine_part': ep and {'id': ep['id'], 'page': ep['page'], 'inc': ep['inc'], 'mode': ep['mode'], 'rule': rule_of(ep['basis']), 'src': ep['src']},
                           'engine_eq_row': eq, 'consumed_by_row': bool(ep and ep['basis'] and (r['id'] in ep['basis'] or 'hador2' in ep['basis'])), 'directory_eq_row': (dir_same(res, op) if res else None) if not cands else bool(op and (any(c in op['ids'] for c in cands) or any(HY[c]['page'] in op['pages'] for c in cands) or (op['inc'] and any(armkey(op['inc'])[:7] == armkey(HY[c]['incipit'])[:7] for c in cands)))), 'row_candidates': len(cands), 'engine_resolution_agrees': bool(res and cands and res['id'] in cands), 'directory_printed': bool(op)})
            ob['hymns'] = hs; obs.append(ob)
        rows_out.append({'table': tb['id'], 'letter': tb['letter'], 'id': r['id'], 'ordinal': r['ordinal'], 'date_verbatim': r['date_verbatim'], 'text': r['text'], 'tone': r['tone'], 'fast': r['fast'], 'rubric': r['rubric'], 'hymns': r['hymns'],
                         'links': link_by_row.get(r['id'], []), 'observations': obs})
print(nrows, 'rows;', sum(1 for r in rows_out if r['observations']), 'rows with at least one audited date')
json.dump(rows_out, open(sys.argv[2], 'w'), ensure_ascii=False)
