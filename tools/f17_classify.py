#!/usr/bin/env python3
"""F17 read-only: classify every wrong directory tag (engine vs eight printed directories) as CONSENSUS-FIXABLE / SELF-DISAGREE / SINGLETON / KEY-AMBIGUOUS.
   node tools/f17_dump.mjs ENGINE.json ; python3 tools/f17_classify.py ENGINE.json OUT.json   (reads oracle.json and data/calendar/canon_parts.json only)"""
import json, re, sys, os, collections
D6 = '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/'
ROOT = '/Users/frharoutiun/Documents/Church/Coding/07 - Liturgical Calendar Site'
E = json.load(open(sys.argv[1])); O = json.load(open(os.environ.get('F10_ORACLE') or (D6 + 'directories_v4/oracle.json')))['days']   # pass 5: F10_ORACLE=<corrected scoring copy> (Annunciation night Orhnutyun slot) like the other scoring tools
CP = json.load(open(ROOT + '/data/calendar/canon_parts.json'))['canons']
HY = {}; CANON_OF = {}
for cid, c in CP.items():
    for h in c['hymns']: HY[h['id']] = h; CANON_OF[h['id']] = cid
PARTS = ['orhnutyun', 'harts', 'metsatsutse', 'voghormya', 'der_hergnits', 'mankunk', 'jashoo', 'hampartsi']
def armkey(s):
    s = re.sub(r'[^ա-և]', '', str(s or '').lower()); return s.replace('ը', '').replace('ու', 'ւ').replace('և', 'եւ')
okey = lambda x: armkey(x)[:7]
CONF = [{'Գ', 'Դ'}, {'Ձ', 'Կ'}, {'Ա', 'Բ'}]
def glyph_only(a, b):
    """modes like ԳԿ vs ԴԿ differ only by one confusable glyph pair"""
    if not a or not b or len(a) != 2 or len(b) != 2 or a == b: return False
    d = [(x, y) for x, y in zip(a, b) if x != y]
    return len(d) == 1 and {d[0][0], d[0][1]} in CONF
def key_of(t):
    rs = t.get('resolution') or {}; cands = rs.get('candidates') or []
    ids = pages = None
    if rs.get('status') in ('resolved', 'page_only') and rs.get('hymn_id'): ids = [rs['hymn_id']]; pages = rs.get('pages') or [rs.get('page')]
    elif rs.get('status') == 'resolved' and rs.get('page'): ids = []; pages = rs.get('pages') or [rs.get('page')]
    elif rs.get('status') == 'ambiguous' and cands: ids = [c['hymn_id'] for c in cands]; pages = [c['page'] for c in cands]
    if ids is None: return None
    inc = t.get('incipit_text') or ''
    return {'ids': set(ids), 'pages': set(p for p in pages if p), 'ok': okey(inc) if len(okey(inc)) >= 5 else None, 'mode': t.get('mode'), 'status': rs.get('status'),
            'cand_modes': sorted({c.get('mode') for c in cands if c.get('mode')}), 'ncand_open': len({okey(c.get('incipit')) for c in cands}), 'form': t.get('form'), 'inc': inc}
def same(a, b):
    return bool((a['ids'] & b['ids']) or (a['pages'] & b['pages']) or (a['ok'] and b['ok'] and a['ok'] == b['ok']))
def engine_pick(iso, part):
    ev = E.get(iso)
    if not ev or 'error' in ev: return None, []
    hs = []; src = []
    for p in ev['parts']:
        if p['part'] == part and not p['suppressed']:
            src.append(p['source']); hs += [dict(h, source=p['source']) for h in p['hymns']]
    return (hs[0] if hs else None), hs
def judge(iso, part, k):
    e0, hs = engine_pick(iso, part)
    if not hs: return 'none', e0, hs
    if e0['id'] in k['ids']: return 'id_first', e0, hs
    if e0['page'] in k['pages']: return 'page_first', e0, hs
    if k['ok'] and len(okey(e0['inc'])) >= 5 and okey(e0['inc']) == k['ok']: return 'open_first', e0, hs
    if any(h['id'] in k['ids'] or h['page'] in k['pages'] for h in hs): return 'any', e0, hs
    return 'wrong', e0, hs
# ---- situation keys
def sent0(c): return re.split(r'[։:]', c or '')[0]
def keys_of(v):
    c = v.get('commemoration') or ''; s0 = armkey(sent0(c)); off = v.get('easter_offset'); fk = v.get('fixed_key')
    if off is not None and -70 <= off <= 56: coarse = ('off', off); fine = coarse
    elif ('կիր' in s0) or re.match(r'^[ա-ֆ]{1,3}օր', s0) or s0 == 'պահք' or s0 == '': coarse = ('lbl', s0[:24], v['weekday'] if s0 in ('', 'պահք') else ''); fine = coarse + (v['weekday'],)
    else: coarse = ('fix', fk, s0[:16]); fine = coarse + (v['weekday'],)
    return coarse, fine
def overlay_key(v):
    ss = [armkey(x) for x in re.split(r'[։:]', v.get('commemoration') or '')][1:]
    ss = [x for x in ss if len(x) >= 6 and 'հսկումն' not in x and 'հանգստեանշարական' not in x]
    return ('ovl', v.get('fixed_key'), ss[0][:16]) if ss else None
G1 = collections.defaultdict(list); G2 = collections.defaultdict(list); G3 = collections.defaultdict(list); KEYS = {}
for d, v in O.items():
    c, f = keys_of(v); o = overlay_key(v); KEYS[d] = (c, f, o); G1[c].append(d); G2[f].append(d)
    if o: G3[o].append(d)
def others(iso, part, which):
    g = {'coarse': G1, 'fine': G2, 'overlay': G3}[which]; key = KEYS[iso][{'coarse': 0, 'fine': 1, 'overlay': 2}[which]]; yr = O[iso]['year']; out = []
    if key is None: return out
    for d in g[key]:
        if O[d]['year'] == yr: continue
        t = O[d]['parts'].get(part)
        if not t: out.append((d, 'absent', None)); continue
        k = key_of(t)
        out.append((d, 'tag', k) if k else (d, 'unusable', None))
    return out
# ---- main
rows = []; tot = collections.Counter(); res_c = collections.Counter()
for iso, v in O.items():
    for part in PARTS:
        t = v['parts'].get(part)
        if not t: continue
        k = key_of(t)
        if not k: tot[(part, 'unscored')] += 1; continue
        r, e0, hs = judge(iso, part, k); tot[(part, 'scored')] += 1; res_c[(part, r)] += 1
        if r in ('id_first', 'page_first', 'open_first'): continue
        flags = []
        if r == 'none': flags.append('engine_no_pick')
        if e0 and e0['id'] in HY and HY[e0['id']].get('part') and HY[e0['id']]['part'] != part: flags.append('engine_hymn_is_other_part_type:' + str(HY[e0['id']]['part']))
        # wrong canon: engine's hymn canon vs canon of the printed hymn(s)
        pc = {CANON_OF[i] for i in k['ids'] if i in CANON_OF}
        if e0 and pc and CANON_OF.get(e0['id']) not in pc: flags.append('engine_other_canon')
        ev = E[iso]['parts']; prim = E[iso].get('canon')
        eng = None
        if e0:
            eng = {'id': e0['id'], 'page': e0['page'], 'inc': e0['inc'], 'mode': e0['mode'], 'source': e0['source'], 'basis': e0['basis'], 'n_picks': len(hs)}
        info = {'date': iso, 'year': v['year'], 'weekday': v['weekday'], 'easter_offset': v['easter_offset'], 'part': part, 'result_vs_engine': r,
                'printed': {'tag': t.get('tag_verbatim'), 'mode': t.get('mode'), 'series': t.get('series_no'), 'incipit': t.get('incipit_text'), 'status': k['status'], 'ids': sorted(k['ids'])[:6], 'pages': sorted(k['pages'])[:6]},
                'engine': eng, 'flags': flags, 'situation_key': list(KEYS[iso][0]), 'commemoration': (v.get('commemoration') or '')[:90]}
        # key ambiguity
        amb = []
        if k['status'] == 'ambiguous' and k['ncand_open'] >= 2: amb.append('several_openings_%d' % k['ncand_open'])
        if k['status'] == 'page_only': amb.append('page_only')
        if not k['ok'] and k['status'] != 'resolved': amb.append('no_opening_named')
        if len(k['cand_modes']) >= 2 and any(glyph_only(a, b) for a in k['cand_modes'] for b in k['cand_modes']): amb.append('candidates_differ_by_glyph_pair')
        if k['mode'] and any(glyph_only(k['mode'], m) for m in k['cand_modes']): amb.append('printed_mode_vs_catalog_glyph_pair')
        if e0 and k['mode'] and glyph_only(k['mode'], e0['mode']) and e0['page'] not in k['pages']: amb.append('engine_mode_glyph_pair_of_printed')
        info['key_ambiguity'] = amb
        # evidence from other years
        def ev_for(which):
            oth = others(iso, part, which); tg = [(d, kk) for d, s, kk in oth if s == 'tag']
            ag = [d for d, kk in tg if same(k, kk)]; dis = [d for d, kk in tg if not same(k, kk)]
            absent = [d for d, s, kk in oth if s == 'absent']
            # does the engine pick agree with the others (so this year is the odd one)?
            eag = []
            if e0:
                ek = {'ids': {e0['id']}, 'pages': {e0['page']}, 'ok': okey(e0['inc']) if len(okey(e0['inc'])) >= 5 else None}
                eag = [d for d, kk in tg if same(ek, kk)]
            return {'agree': ag, 'disagree': dis, 'absent': absent, 'engine_agrees_with': eag, 'n_other_years_with_key': len(oth), 'unusable': [d for d, s, kk in oth if s == 'unusable']}
        e1 = ev_for('coarse'); e2 = ev_for('fine'); e3 = ev_for('overlay'); info['evidence_coarse'] = e1; info['evidence_fine'] = e2; info['evidence_overlay'] = e3
        def cons(e): return len(e['agree']) >= 2 and not e['disagree'] and not e['absent']
        def cons_soft(e): return len(e['agree']) >= 2 and not e['disagree']
        cls = None; via = None
        if cons(e1): cls, via = 'CONSENSUS-FIXABLE', 'coarse'
        elif cons(e2) and e2['agree']: cls, via = 'CONSENSUS-FIXABLE', 'fine(weekday)'
        elif cons(e3): cls, via = 'CONSENSUS-FIXABLE', 'overlay(feast on the day)'
        elif cons_soft(e1): cls, via = 'CONSENSUS-FIXABLE', 'coarse(other years lack the part)'
        elif cons_soft(e2): cls, via = 'CONSENSUS-FIXABLE', 'fine(other years lack the part)'
        elif cons_soft(e3): cls, via = 'CONSENSUS-FIXABLE', 'overlay(other years lack the part)'
        if cls is None:
            best = max([e1, e2, e3], key=lambda e: (len(e['agree']) + len(e['disagree']), e is not e1))
            ntg = len(best['agree']) + len(best['disagree'])
            if len(best['engine_agrees_with']) >= 2 and len(best['engine_agrees_with']) >= 0.66 * ntg and not (set(best['engine_agrees_with']) & set(best['agree'])): cls, via = 'SELF-DISAGREE', 'outlier_year(engine matches %d other years)' % len(best['engine_agrees_with'])
            elif amb: cls, via = 'KEY-AMBIGUOUS', ','.join(amb)
            elif any(e['agree'] and not e['disagree'] for e in (e1, e2, e3)): cls, via = 'WEAK-ONE-YEAR', 'one other year agrees, none disagree'
            elif all(e['n_other_years_with_key'] == 0 for e in (e1, e2, e3)): cls, via = 'SINGLETON', 'no other year has the situation key'
            else:
                tg_n = len(best['agree']) + len(best['disagree'])
                if tg_n == 0: cls, via = 'SINGLETON', 'other years with key print nothing usable for the part'
                else:
                    cls = 'SELF-DISAGREE'; majority = len(best['agree']) > len(best['disagree'])
                    via = ('contested_but_majority_agrees (%d vs %d)' % (len(best['agree']), len(best['disagree']))) if majority else 'other_years_print_other_hymns (%d agree, %d differ, %d absent)' % (len(best['agree']), len(best['disagree']), len(best['absent']))
        if cls == 'SELF-DISAGREE':
            a, dd = len(best['agree']), len(best['disagree'])
            info['majority_fixable_purity80'] = bool(a >= 3 and a / max(1, a + dd) >= 0.8)
            info['agree_disagree'] = [a, dd]
        info['class'] = cls; info['class_via'] = via
        rows.append(info)
json.dump({'scored_counts': {f'{p}|{s}': n for (p, s), n in tot.items()}, 'result_counts': {f'{p}|{s}': n for (p, s), n in res_c.items()}, 'rows': rows}, open(sys.argv[2], 'w'), ensure_ascii=False)
print(len(rows), 'wrong tags')
