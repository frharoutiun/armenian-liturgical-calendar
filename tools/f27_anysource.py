#!/usr/bin/env python3
"""Round 21: 'any-source match' and 'chosen-winner' scores. A tag is correct if the engine's hymn matches ANY directory year's print for the same situation (key = primary, ex, wk, fn as in the situation table).
The winner of a situation where the years disagree is chosen by: (1) the pure-Hador decision when it equals one of the variants; (2) else the 2026 edition's print (newest Etchmiadzin directory; matches the book order); (3) else the majority variant. Reason and alternatives are recorded.
  python3 tools/f27_anysource.py engine_dump.json rows_prefix(/tmp/is_) pure.json OUT.json"""
import json, sys, os, collections
sys.path.insert(0, os.path.dirname(__file__)); import f18_situation as S, f21_tiers as T
from f12_inherit import *
pre = sys.argv[2]; PURE = json.load(open(sys.argv[3])); OUT = sys.argv[4]
YEARS = (2013, 2015, 2016, 2017, 2019, 2020, 2022, 2026); PARTS = ('orhnutyun', 'harts', 'mankunk', 'jashoo', 'hampartsi')
O = S.O
def keys(d, p):
    ks = [S.key_of(d), T.key2(d, 'ex'), T.key2(d, 'wk')]
    if p in ('jashoo', 'hampartsi'): ks.append(T.key2(d, 'fn'))
    return [k for k in ks if k]
IDX = collections.defaultdict(list)     # (key, part) -> [(date, year, print)]
for d, v in O.items():
    for p in PARTS:
        t = v['parts'].get(p)
        if t and t['ids']:
            for k in keys(d, p): IDX[(k, p)].append((d, v['year'], t))
def hit(t, hid): return hid in t['ids'] or HY[hid]['page'] in t['pages'] or bool(t['inc'] and armkey(t['inc'])[:7] == armkey(HY[hid]['incipit'])[:7])
res = collections.defaultdict(collections.Counter); winners = {}; rows = []
for y in YEARS:
    for r in json.load(open(f'{pre}{y}.json'))['rows']:
        p, d = r['part'], r['date']
        if p not in PARTS or not r['pick']: continue
        pid = r['pick']['id']; own = O[d]['parts'].get(p)
        if not own: continue
        tag = 'main' if y != 2019 else '2019'; c = res[(p, tag)]; c['n'] += 1
        strict = r['result'] == 'id_first'; c['strict'] += strict
        ks = keys(d, p)
        # variants: distinct prints for the situation (by opening/page/id equivalence), restricted to the first key that has >= 2 years
        pk = S.key_of(d)   # the situation itself (primary key); the weekday tiers group different situations and are only used for the any-source match
        key_used = pk if pk and len({yy for _, yy, _ in IDX.get((pk, p), []) if yy != 2019}) >= 2 else None
        prints = [(dd, yy, t) for dd, yy, t in IDX.get((key_used, p), []) if yy != 2019] if key_used else [(d, y, own)]
        anyp = [(dd, yy, t) for k in ks for dd, yy, t in IDX.get((k, p), [])]
        any_ok = any(hit(t, pid) for _, _, t in anyp) or hit(own, pid)
        c['any_source'] += any_ok
        # variant groups
        groups = []
        for dd, yy, t in prints:
            for g in groups:
                if any(hit(g['t'], i) for i in t['ids']) or bool(set(t['pages']) & set(g['t']['pages'])) or (t['inc'] and g['t']['inc'] and armkey(t['inc'])[:7] == armkey(g['t']['inc'])[:7]): g['years'].add(yy); break
            else: groups.append({'t': t, 'years': {yy}})
        disagree = len(groups) > 1; c['situations_disagree'] += disagree
        if disagree:
            kk = (key_used, p)
            if kk not in winners:
                pure = PURE.get(d, {}).get('parts', {}).get(p) if d in PURE else None; why = None; win = None
                if pure and pure.get('decided'):
                    for g in groups:
                        if any(hit(g['t'], i) for i in pure['hymnIds']): win, why = g, f"Hador-first: {pure['rule']} ({pure['source']}) names this variant"; break
                if not win:
                    g26 = [g for g in groups if 2026 in g['years']]
                    if g26: win, why = g26[0], '2026 edition (newest Etchmiadzin directory; the book order and the site agree with it)'
                if not win: win, why = max(groups, key=lambda g: len(g['years'])), 'majority of the directory years'
                winners[kk] = {'key': key_used, 'part': p, 'winner_years': sorted(win['years']), 'winner_print': {'incipit': win['t']['inc'], 'pages': sorted(win['t']['pages']), 'ids': sorted(win['t']['ids'])}, 'reason': why,
                               'alternatives': [{'years': sorted(g['years']), 'incipit': g['t']['inc'], 'pages': sorted(g['t']['pages'])} for g in groups if g is not win]}
            w = winners[kk]; wt = {'ids': set(w['winner_print']['ids']), 'pages': set(w['winner_print']['pages']), 'inc': w['winner_print']['incipit']}
            ok_w = hit(wt, pid); c['disagree_vs_winner'] += ok_w; c['disagree_n'] += 1
        else: c['disagree_vs_winner'] += strict or any_ok; c['disagree_n'] += 0
        c['winner_score'] += (hit(wt, pid) if disagree else (strict or any_ok))
for k, v in sorted(res.items()): pass
print('part | tags | strict (vs the day\'s own print) | any-source match | vs chosen winner | tags in disagreeing situations')
tot = collections.Counter()
for tag in ('main', '2019'):
    print('==', tag)
    for p in PARTS:
        v = res.get((p, tag))
        if not v: continue
        print(f"{p:10} n={v['n']:5} strict={100*v['strict']/v['n']:.1f}%  any-source={100*v['any_source']/v['n']:.1f}%  vs-winner={100*v['winner_score']/v['n']:.1f}%  disagreeing-situation tags={v['situations_disagree']}")
        if tag == 'main': tot.update(v)
print(f"ALL main n={tot['n']} strict={100*tot['strict']/tot['n']:.1f}% any-source={100*tot['any_source']/tot['n']:.1f}% vs-winner={100*tot['winner_score']/tot['n']:.1f}%  disagreeing={tot['situations_disagree']}")
json.dump({'protocol': 'shipped engine tables (directory years in training, 2019 not), all 8 directory years; strict = engine matches the day\'s own print; any-source = matches the print of ANY year for the same situation key; winner chosen per disagreeing situation (Hador-first, else 2026 edition, else majority)', 'counts': {f'{p}|{t}': dict(v) for (p, t), v in res.items()}, 'winners': list(winners.values())}, open(OUT, 'w'), ensure_ascii=False, indent=1)
