#!/usr/bin/env python3
"""Round 22: score the year scrub. For each year (2022, 2026): engine without overlay (base), with the full overlay (full), with the half overlay (half; printed tags of even days of the year only), each with the leave-one-year-out tables (loyo = the year is unseen) and the shipped tables (in-sample).
Truth: sacredtradition.am pages of that year (2026: the 72 same-year days; 2022: past-year pages) for the parts the directory does NOT print that day (UNPRINTED) and for the printed ones; and for the half test the directory's own print on the withheld (odd) days.
  python3 tools/f29_scrub_eval.py"""
import json, sys, os, collections, datetime
sys.path.insert(0, os.path.dirname(__file__)); sa = sys.argv; sys.argv = ['x', '/dev/null']
from f12_inherit import *
sys.argv = sa
V = json.load(open(D6 + 'site_build/F13_site_days_v2.json')); O = oracle_days()
PARTS = ['harts', 'metsatsutse', 'voghormya', 'der_hergnits', 'mankunk', 'hampartsi']
def resolve(part, x):
    k = armkey(x.get('opening', ''))[:10]; ids = [h for h in BYKEY.get(k, []) if HY[h]['part'] == part]
    return [h for h in ids if HY[h].get('mode') == x.get('mode')] or ids
def site_truth(year):
    out = {}
    if year == 2026:
        for d, v in V['v1_days'].items():
            for x in v['parts']:
                if x['part'] in PARTS and x.get('resolved') and (d, x['part']) not in out:
                    out[(d, x['part'])] = {'ids': {r['id'] for r in x['resolved']}, 'pages': {r['page'] for r in x['resolved']}, 'inc': x.get('opening', '')}
    for pg in V['v2_pages']:
        if pg['date'].startswith(str(year)) and year != 2026:
            for part, x in pg['site'].items():
                if part in PARTS:
                    ids = resolve(part, x)
                    if ids: out[(pg['date'], part)] = {'ids': set(ids), 'pages': {HY[i]['page'] for i in ids}, 'inc': x.get('opening', '')}
    return out
def hit(t, hid): return hid in t['ids'] or HY[hid]['page'] in t['pages'] or bool(t['inc'] and armkey(t['inc'])[:7] == armkey(HY[hid]['incipit'])[:7])
def dir_truth(d, p):
    t = O.get(d, {}).get('parts', {}).get(p); return {'ids': set(t['ids']), 'pages': set(t['pages']), 'inc': t['inc']} if t and t['ids'] else None
res = {}
for y in (2022, 2026):
    T = site_truth(y)
    for mode in ('loyo', 'insample'):
        pre = 'sc_' if mode == 'loyo' else 'sc_i'
        R = {k: json.load(open(f'/tmp/{pre}{k}_{y}.json')) if mode == 'loyo' else json.load(open(f'/tmp/sc_i{k}_{y}.json')) for k in (('base', 'full') if mode == 'insample' else ('base', 'full', 'half'))}
        if mode == 'insample': R = {'base': json.load(open(f'/tmp/sc_ibase_{y}.json')), 'full': json.load(open(f'/tmp/sc_ifull_{y}.json'))}
        else: R = {k: json.load(open(f'/tmp/sc_{k}_{y}.json')) for k in ('base', 'full', 'half')}
        c = collections.Counter()
        for (d, p), t in T.items():
            printed = bool(dir_truth(d, p)); tag = 'printed' if printed else 'UNPRINTED'
            for k, D in R.items():
                e = D.get(d, {}).get('parts', {}).get(p); ok = bool(e and hit(t, e['id']))
                c[(p, tag, k, 'n')] += 1 if k == 'base' else 0; c[(p, tag, k, 'ok')] += ok
        res[(y, mode)] = c
        print(f'== {y} {mode}: site truth, per part (hits of {{base, full overlay, half overlay}})')
        for p in PARTS:
            for tag in ('UNPRINTED', 'printed'):
                n = c[(p, tag, 'base', 'n')]
                if n: print(f"  {p:13} {tag:9} n={n:3}  base {c[(p,tag,'base','ok')]:3}  full {c[(p,tag,'full','ok')]:3}" + (f"  half {c[(p,tag,'half','ok')]:3}" if mode == 'loyo' else ''))
        tn = {tag: sum(c[(p, tag, 'base', 'n')] for p in PARTS) for tag in ('UNPRINTED', 'printed')}
        for tag in ('UNPRINTED', 'printed'):
            print(f"  ALL {tag:9} n={tn[tag]}  base {sum(c[(p,tag,'base','ok')] for p in PARTS)}  full {sum(c[(p,tag,'full','ok')] for p in PARTS)}" + (f"  half {sum(c[(p,tag,'half','ok')] for p in PARTS)}" if mode == 'loyo' else ''))
    # half test against the directory's own print on the withheld (odd day-of-year) days, loyo tables
    R = {k: json.load(open(f'/tmp/sc_{k}_{y}.json')) for k in ('base', 'half', 'full')}; c = collections.Counter()
    for d, v in O.items():
        if v['year'] != y: continue
        doy = datetime.date.fromisoformat(d).timetuple().tm_yday
        for p in PARTS + ['orhnutyun', 'jashoo']:
            t = dir_truth(d, p)
            if not t: continue
            grp = 'withheld' if doy % 2 else 'kept'
            for k in ('base', 'half', 'full'):
                e = R[k].get(d, {}).get('parts', {}).get(p); c[(p, grp, k)] += bool(e and hit(t, e['id']))
            c[(p, grp, 'n')] += 1
    print(f'== {y} half-printed test (loyo tables), against the directory print:')
    for p in PARTS + ['jashoo']:
        for grp in ('withheld', 'kept'):
            n = c[(p, grp, 'n')]
            if n: print(f"  {p:13} {grp:8} n={n:3} base {c[(p,grp,'base')]:3} half-overlay {c[(p,grp,'half')]:3} full {c[(p,grp,'full')]:3}")
    tw = {g: sum(c[(p, g, 'n')] for p in PARTS + ['jashoo']) for g in ('withheld', 'kept')}
    for g in ('withheld', 'kept'): print(f"  ALL {g:8} n={tw[g]} base {sum(c[(p,g,'base')] for p in PARTS+['jashoo'])} half {sum(c[(p,g,'half')] for p in PARTS+['jashoo'])} full {sum(c[(p,g,'full')] for p in PARTS+['jashoo'])}")
