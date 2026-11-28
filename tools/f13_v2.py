#!/usr/bin/env python3
"""F13 v2 / F21 arbitration: for every fetched page of F21_site_dates.json 'informative_only_requests' (and the three probes), compare the site's print for that date+part with the
printed directory tag of EACH directory year that the plan lists in tags_settled. Writes F13_site_days_v2.json (earlier rows kept) and F13_SITE_V2_REPORT.md.
usage: python3 tools/f13_v2.py [--first N]   (N = only the first N informative requests, e.g. 20 for the interim check)"""
import json, os, sys, re, collections, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import f13_parse as P
SB = P.D + '/output/site_build'
F21 = json.load(open(SB + '/F21_site_dates.json')); ORA = json.load(open(P.D + '/output/directories_v4/oracle.json'))['days']
N = int(sys.argv[sys.argv.index('--first') + 1]) if '--first' in sys.argv else None
def sub_of(abbr, full):
    full = [w.lower() for w in re.findall(r'[^\s\.,։:]+', full or '')]; toks = [t.lower() for t in re.findall(r'[^\s\.,։:]+', abbr or '')]
    def ok(t, w):
        if t == w: return True
        if not w or t[0] != w[0]: return False
        i = 0
        for ch in w:
            if i < len(t) and ch == t[i]: i += 1
        return i == len(t)
    return bool(toks) and all(any(ok(t, w) for w in full) for t in toks)
def same_kind(a, b): return (not a or not b) or sub_of(a, b) or sub_of(b, a) or P.ak(a) == P.ak(b)
def match(d, s):
    """directory tag d vs site section s. strict: same mode + series/kind where both printed; opening: same opening (7+ letters); either => match"""
    mode = bool(d.get('mode')) and d['mode'] == s['mode']
    strict = mode and (not d.get('series_no') or not s['series'] or d['series_no'] == s['series']) and same_kind(d.get('kind'), s['kind'])
    op = P.same_open(s['opening'], d.get('incipit_text') or '')
    return strict, mode, op
fetched = {}
def site(date, page):
    key = (date, page)
    if key not in fetched:
        path = P.CACHE + '/%s_%s.html' % (date.replace('-', ''), page)
        fetched[key] = None
        if os.path.exists(path):
            h, secs = P.parse_page(path); first = {}
            for s in secs:
                if s['part'] not in first: first[s['part']] = s
            fetched[key] = {'head': h, 'parts': first}
    return fetched[key]
reqs = F21['informative_only_requests'][:N] if N else F21['informative_only_requests']
probes = F21['requests'][:3]
rows = []; byyear = collections.defaultdict(lambda: collections.Counter()); own = collections.Counter(); bad = []
for r in probes + reqs:
    pg = site(r['date'], r['page_id'])
    if not pg: continue
    ym = r['date'][:4]
    row = {'date': r['date'], 'page_id': r['page_id'], 'site_titles': pg['head']['titles'], 'site': {p: {k: s[k] for k in ('tag', 'mode', 'series', 'kind', 'opening')} for p, s in pg['parts'].items()}, 'tags': []}
    # own-year check: the directory of the page's own year
    od = ORA.get(r['date'], {}).get('parts', {})
    for part, s in pg['parts'].items():
        d = od.get(part) or (od.get('mankunk+hampartsi') if part in ('mankunk', 'hampartsi') else None)
        if d: st, mo, op = match(d, s); own['n'] += 1; own['strict'] += st; own['mode'] += mo; own['opening_or_strict'] += (st or op)
        if d and not (match(d, s)[0] or match(d, s)[2]): bad.append((r['date'], part, d.get('tag_verbatim'), s['tag'], s['opening'][:30]))
    for tg in r.get('tags_settled', []):
        tdate, part = tg.split('|'); yr = tdate[:4]; d = ORA.get(tdate, {}).get('parts', {}).get(part) or ORA.get(tdate, {}).get('parts', {}).get('mankunk+hampartsi')
        s = pg['parts'].get(part)
        if not d or not s: row['tags'].append({'tag': tg, 'result': 'no directory tag' if not d else 'site does not print this part'}); continue
        st, mo, op = match(d, s); row['tags'].append({'tag': tg, 'directory': d.get('tag_verbatim'), 'strict': st, 'mode': mo, 'opening': op, 'match': st or op})
        c = byyear[yr]; c['n'] += 1; c['match'] += (st or op); c['mode'] += mo
    rows.append(row)
out = json.load(open(SB + '/F13_site_days.json')); out2 = {'schema': 'f13-site-days/2', 'built': datetime.datetime.now().isoformat(timespec='seconds'), 'v1_days': out['days'], 'v2_pages': rows}
json.dump(out2, open(SB + '/F13_site_days_v2.json.tmp', 'w'), ensure_ascii=False, indent=1); os.replace(SB + '/F13_site_days_v2.json.tmp', SB + '/F13_site_days_v2.json')
R = ['# F13 v2 report: past-year pages against the directory years\n', 'Pages parsed: %d (3 probes + the informative-only requests present in the cache; requested %s).' % (len(rows), N or 'all'),
     '\nOwn-year agreement (site print for date D vs the directory of the same year, every part the directory lists): %s\n' % dict(own),
     '### Site against each directory year, over the tags_settled of the plan (match = same mode+series/kind or same opening)\n', '| directory year | tags | match | mode only |', '|---|---|---|---|']
for y in sorted(byyear): c = byyear[y]; R.append('| %s | %d | %d (%d%%) | %d |' % (y, c['n'], c['match'], 100 * c['match'] // c['n'], c['mode']))
R.append('\n### Own-year disagreements (site vs same-year directory)\n'); R += ['- %s %s dir[%s] site[%s] %s' % b for b in bad]

# ---- per situation (page date + part): which directory years the site matches
sit = collections.defaultdict(lambda: {'match': [], 'differ': [], 'nodir': []})
for r in rows:
    for t in r['tags']:
        d, part = t['tag'].split('|'); y = d[:4]
        k = (r['date'], r['page_id'], part)
        if 'match' not in t: sit[k]['nodir'].append(y)
        else: sit[k]['match' if t['match'] else 'differ'].append(y)
R.append('\n## Per situation (page date, part): directory years the site matches / differs from\n')
R.append('| page date | part | site matches years | site differs from years | no directory tag |'); R.append('|---|---|---|---|---|')
pat = collections.Counter(); dec = 0
for (d, pg, part), v in sorted(sit.items()):
    R.append('| %s | %s | %s | %s | %s |' % (d, part, ','.join(sorted(v['match'])) or '-', ','.join(sorted(v['differ'])) or '-', ','.join(sorted(v['nodir'])) or '-'))
    if v['match'] and v['differ']: dec += 1
    pat[tuple(sorted(v['match']))] += 1
R.insert(3, '\nSituations (page date x part): %d; of them %d split the directory years (the site agrees with some years and differs from others).\nMost common sets of matching years: %s\n' % (len(sit), dec, '; '.join('%s x%d' % (','.join(k) or 'none', n) for k, n in pat.most_common(8))))
open(SB + '/F13_SITE_V2_REPORT.md.tmp', 'w').write('\n'.join(R) + '\n'); os.replace(SB + '/F13_SITE_V2_REPORT.md.tmp', SB + '/F13_SITE_V2_REPORT.md'); print('\n'.join(R[:40]))
