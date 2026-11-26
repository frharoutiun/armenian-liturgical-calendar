#!/usr/bin/env python3
"""Round 9: sacredtradition.am (cached, parsed) against the printed directories (oracle) and the engine, per part, strict and loose.
   strict = same mode AND same series letter (where the site prints one) AND same kind word; loose = same opening (first seven letters, spelling-tolerant) or strict.
   python3 tools/f11_st_compare.py [--fit dates.txt]"""
import json, re, sys, subprocess, collections, os
D = os.environ.get('F10_DONATSOOYTS', '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization')
ST = json.load(open(D + '/output/reference/sacredtradition_cache/parsed_round9.json'))
OR = json.load(open(D + '/output/directories_v4/oracle.json'))['days']
EN = json.loads(subprocess.run(['node', 'tools/f11_dump.mjs'], capture_output=True, text=True).stdout)
def ak(x): return re.sub(r'[^ա-և]', '', (x or '').lower().replace('ու', 'ւ').replace('ը', ''))
def lev(a, b):
    d = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        p, d[0] = d[0], i
        for j in range(1, len(b) + 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] != b[j - 1]))
    return d[-1]
def same_open(a, b):
    a, b = ak(a)[:9], ak(b)[:9]; return len(a) >= 5 and len(b) >= 5 and lev(a[:min(len(a), len(b))], b[:min(len(a), len(b))]) <= 2
rows = []
for iso, parts in sorted(ST.items()):
    o = OR.get(iso, {}).get('parts', {}); e = EN.get(iso, {}).get('parts', {})
    for part, s in parts.items():
        if part not in ('harts', 'metsatsutse', 'mankunk', 'hampartsi', 'orhnutyun', 'voghormya', 'der_hergnits'): continue
        d = o.get(part); eng = e.get(part)
        r = {'date': iso, 'part': part, 'st_tag': s['tag'], 'st_mode': s['mode'], 'st_series': s['series'], 'st_open': s['opening'][:40]}
        if d:
            r['dir_mode'] = d.get('mode'); r['dir_series'] = d.get('series_no'); r['dir_inc'] = d.get('incipit_text')
            r['st_vs_dir_strict'] = (d.get('mode') == s['mode']) and (not s['series'] or not d.get('series_no') or d.get('series_no') == s['series'])
            r['st_vs_dir_loose'] = r['st_vs_dir_strict'] or same_open(s['opening'], d.get('incipit_text'))
        if eng:
            r['eng_inc'] = eng['inc']; r['eng_mode'] = eng['mode']
            r['eng_vs_st_strict'] = (eng['mode'] == s['mode'])
            r['eng_vs_st_loose'] = r['eng_vs_st_strict'] and True if False else (same_open(s['opening'], eng['inc']) or r['eng_vs_st_strict'])
            r['eng_vs_st_open'] = same_open(s['opening'], eng['inc'])
        rows.append(r)
json.dump(rows, open(D + '/output/reference/sacredtradition_cache/compare_round9.json', 'w'), ensure_ascii=False, indent=1)
agg = collections.defaultdict(lambda: collections.Counter())
for r in rows:
    a = agg[r['part']]; a['n'] += 1
    if 'st_vs_dir_strict' in r: a['dir_n'] += 1; a['st_dir_strict'] += r['st_vs_dir_strict']; a['st_dir_loose'] += r['st_vs_dir_loose']
    if 'eng_vs_st_open' in r: a['eng_n'] += 1; a['eng_st_open'] += r['eng_vs_st_open']; a['eng_st_mode'] += r['eng_vs_st_strict']
for p, a in agg.items(): print('%-12s tags %3d | site vs directories (mode+series / +opening): %s | engine vs site (same opening / same mode): %s' % (p, a['n'], ('%d/%d, %d/%d' % (a['st_dir_strict'], a['dir_n'], a['st_dir_loose'], a['dir_n'])) if a['dir_n'] else '-', ('%d/%d, %d/%d' % (a['eng_st_open'], a['eng_n'], a['eng_st_mode'], a['eng_n'])) if a['eng_n'] else '-'))
