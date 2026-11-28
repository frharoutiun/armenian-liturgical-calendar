#!/usr/bin/env python3
"""F21 read-only planner: which sacredtradition.am pages (date x service page) would settle the most disputed directory tags.
Reads oracle.json, F17_wrong_tags_classified.json, F13_site_days.json and the f9 cache LISTING (file names only). Makes NO request.
python3 tools/f21_plan.py   -> writes output/site_build/F21_site_dates.json and F21_stats.json (the .md is written by hand from these)"""
import json, re, os, collections, datetime
D6 = '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/'
O = json.load(open(D6 + 'directories_v4/oracle.json'))['days']
F17 = json.load(open(D6 + 'site_build/F17_wrong_tags_classified.json'))['rows']
F13 = json.load(open(D6 + 'site_build/F13_site_days.json'))['days']
CACHE = set(os.listdir(D6 + 'reference/sacredtradition_cache/f9'))
PAGE = {'orhnutyun': '110401', 'harts': '110402', 'metsatsutse': '110402', 'voghormya': '110402', 'der_hergnits': '110402', 'mankunk': '110402', 'hampartsi': '110407'}
GA = {2013, 2015, 2019, 2022}; GB = {2016, 2017, 2020, 2026}
def armkey(s):
    s = re.sub(r'[^ա-և]', '', str(s or '').lower()); return s.replace('ը', '').replace('ու', 'ւ').replace('և', 'եւ')
okey = lambda x: armkey(x)[:7]
def key_of(t):  # copied from f17_classify.py
    rs = t.get('resolution') or {}; cands = rs.get('candidates') or []; ids = pages = None
    if rs.get('status') in ('resolved', 'page_only') and rs.get('hymn_id'): ids = [rs['hymn_id']]; pages = rs.get('pages') or [rs.get('page')]
    elif rs.get('status') == 'resolved' and rs.get('page'): ids = []; pages = rs.get('pages') or [rs.get('page')]
    elif rs.get('status') == 'ambiguous' and cands: ids = [c['hymn_id'] for c in cands]; pages = [c['page'] for c in cands]
    if ids is None: return None
    inc = t.get('incipit_text') or ''
    return {'ids': set(ids), 'pages': set(p for p in pages if p), 'ok': okey(inc) if len(okey(inc)) >= 5 else None, 'status': rs.get('status')}
def same(a, b): return bool((a['ids'] & b['ids']) or (a['pages'] & b['pages']) or (a['ok'] and b['ok'] and a['ok'] == b['ok']))
def sent0(c): return re.split(r'[։:]', c or '')[0]
def coarse(v):
    c = v.get('commemoration') or ''; s0 = armkey(sent0(c)); off = v.get('easter_offset'); fk = v.get('fixed_key')
    if off is not None and -70 <= off <= 56: return ('off', off)
    if ('կիր' in s0) or re.match(r'^[ա-ֆ]{1,3}օր', s0) or s0 == 'պահք' or s0 == '': return ('lbl', s0[:24], v['weekday'] if s0 in ('', 'պահք') else '')
    return ('fix', fk, s0[:16])
KEY = {d: coarse(v) for d, v in O.items()}
BYKEY = collections.defaultdict(list)
for d, k in KEY.items(): BYKEY[k].append(d)
def tier(k): return 'B' if (k[0] == 'lbl' and k[1] in ('', 'պահք')) else 'A'   # B = weekday-keyed ordinary day (pointer-governed: one print does not generalise)
TARGET = [r for r in F17 if r['class'] in ('SELF-DISAGREE', 'KEY-AMBIGUOUS')]
def tid(r): return r['date'] + '|' + r['part']
SIT = collections.defaultdict(list)           # (key,part) -> target tag ids
for r in TARGET: SIT[(tuple(r['situation_key']), r['part'])].append(tid(r))
for s in SIT: SIT[s] = sorted(set(SIT[s]))
TAGCLS = {tid(r): r['class'] for r in TARGET}
assert len(TAGCLS) == len(TARGET)
# ---- clusters per situation over ALL years' tags
def clusters(key, part):
    tags = []
    for d in BYKEY.get(key, []):
        t = O[d]['parts'].get(part)
        if not t: continue
        k = key_of(t)
        if k: tags.append((O[d]['year'], d, k))
    cl = []
    for y, d, k in tags:
        for c in cl:
            if any(same(k, k2) for _, _, k2 in c): c.append((y, d, k)); break
        else: cl.append([(y, d, k)])
    return cl
SITINFO = {}
for (key, part), tg in SIT.items():
    cl = clusters(key, part); ycl = {}
    for i, c in enumerate(cl):
        for y, d, k in c: ycl.setdefault(y, set()).add(i)
    a = set().union(*[ycl[y] for y in ycl if y in GA]) if any(y in ycl for y in GA) else set()
    b = set().union(*[ycl[y] for y in ycl if y in GB]) if any(y in ycl for y in GB) else set()
    typ = 'AB-clean split' if (len(a) == 1 and len(b) == 1 and a != b) else ('A and B share a hymn' if a & b else 'mixed')
    SITINFO[(key, part)] = {'n_clusters': len(cl), 'n_years_with_tag': len(ycl), 'ab_type': typ, 'tier': tier(key), 'n_tags': len(tg)}
# ---- candidate pages: (date, page) ; tags settled
def settles(d, page):
    k = KEY[d]; out = set(); sits = []
    for (key, part), tg in SIT.items():
        if key != k or PAGE.get(part) != page: continue
        sits.append((key, part))
        out |= set(tg) if SITINFO[(key, part)]['tier'] == 'A' else {t for t in tg if t.startswith(d + '|')}
    return out, sits
CAND = {}
for d in O:
    for pg in ('110401', '110402', '110407'):
        s, sits = settles(d, pg)
        if s: CAND[(d, pg)] = (s, sits)
def cached(d, pg): return d.startswith('2026') and ('%s_%s.html' % (d.replace('-', ''), pg)) in CACHE
YEARPREF = {2026: 0, 2022: 1, 2020: 2, 2019: 3, 2017: 4, 2016: 5, 2015: 6, 2013: 7}
tot = len(TAGCLS); jashoo = sum(1 for r in TARGET if r['part'] == 'jashoo'); nonweb = jashoo
covered = set(); order = []
# free: cached pages
free = []
for (d, pg), (s, sits) in sorted(CAND.items()):
    if cached(d, pg):
        new = s - covered; covered |= s; free.append({'date': d, 'page_id': pg, 'tags': len(s), 'new': len(new)})
cached_cov = set(covered)
# year-dependence probes: the best page in each of three old years (2022, 2019, 2015), chosen first (they also count)
def gain(c, cov): return len(CAND[c][0] - cov)
def pick(cov, years=None):
    best = None
    for c in CAND:
        if cached(*c) or c in [o['c'] for o in order]: continue
        if years and int(c[0][:4]) not in years: continue
        g = gain(c, cov)
        if g <= 0: continue
        sc = (g, -YEARPREF[int(c[0][:4])], c[0], c[1])
        # tie-break by the lowest year preference value = prefer 2026
        if best is None or sc > best[0]: best = (sc, c)
    return best[1] if best else None
probes = []
cov = set(covered)
for y in (2022, 2019, 2015):
    c = pick(cov, {y})
    if c: order.append({'c': c, 'probe': True}); cov |= CAND[c][0]
while True:
    c = pick(cov)
    if not c: break
    order.append({'c': c, 'probe': False}); cov |= CAND[c][0]
# ---- output list with cumulative coverage
cum = set(cached_cov); rows = []
for i, o in enumerate(order, 1):
    d, pg = o['c']; s, sits = CAND[o['c']]; new = s - cum; cum |= s
    rows.append({'rank': i, 'date': d, 'year': int(d[:4]), 'weekday': O[d]['weekday'], 'page_id': pg, 'service': {'110401': 'matins', '110402': 'lauds', '110407': 'vespers'}[pg],
        'url_pattern': 'https://www.sacredtradition.am/Calendar/zham.php?NM=0&iM=%s&iL=2&ymd=%s' % (pg, d.replace('-', '')),
        'probe_old_year': o['probe'], 'commemoration': (O[d].get('commemoration') or '')[:70],
        'situations': [{'key': list(k), 'part': p, 'tier': SITINFO[(k, p)]['tier'], 'n_clusters': SITINFO[(k, p)]['n_clusters'], 'ab_type': SITINFO[(k, p)]['ab_type'], 'tags': len(SIT[(k, p)])} for k, p in sits],
        'tags_settled': sorted(s), 'new_tags': len(new), 'cumulative_tags': len(cum), 'cumulative_pct_of_731': round(100 * len(cum) / tot, 1),
        'hours_at_105s': round(i * 105 / 3600, 2)})
json.dump({'schema': 'f21-site-dates/1', 'generated': datetime.date.today().isoformat(), 'target_tags': tot, 'jashoo_tags_not_on_site': jashoo,
           'cached_pages_free': free, 'cached_cum_tags': len(cached_cov), 'requests': rows}, open(D6 + 'site_build/F21_site_dates.json', 'w'), ensure_ascii=False, indent=1)
# ---- stats
st = {}
st['situations'] = len(SIT); st['tags'] = tot
st['by_class'] = collections.Counter(TAGCLS.values())
st['by_tier_sits'] = collections.Counter(v['tier'] for v in SITINFO.values())
st['by_tier_tags'] = collections.Counter()
st['by_part_tags'] = collections.Counter(r['part'] for r in TARGET)
st['ab_type_sits'] = collections.Counter(v['ab_type'] for v in SITINFO.values())
st['ab_type_tags'] = collections.Counter()
st['nclusters_sits'] = collections.Counter(v['n_clusters'] for v in SITINFO.values())
for (k, p), v in SITINFO.items(): st['by_tier_tags'][v['tier']] += v['n_tags']; st['ab_type_tags'][v['ab_type']] += v['n_tags']
reach = set(); 
for c, (s, sits) in CAND.items(): reach |= s
st['reachable_tags_any_page'] = len(reach)
st['tags_year_present_in_oracle_dates'] = collections.Counter(int(t[:4]) for t in TAGCLS)
for n in (4, 10, 25, 50, 100, 150, 200, 300): 
    st['cum_at_%d' % n] = rows[n - 1]['cumulative_tags'] if len(rows) >= n else rows[-1]['cumulative_tags']
st['total_pages_in_plan'] = len(rows); st['cum_all'] = rows[-1]['cumulative_tags']; st['cached_cum'] = len(cached_cov)
st['years_of_plan_pages'] = collections.Counter(r['year'] for r in rows[:100])
st['years_of_plan_pages_200'] = collections.Counter(r['year'] for r in rows[:200])
st['svc_100'] = collections.Counter(r['service'] for r in rows[:100]); st['svc_200'] = collections.Counter(r['service'] for r in rows[:200])
# tier-A-only coverage
def tierA(cumset): return sum(1 for t in cumset if any(t in SIT[s] and SITINFO[s]['tier'] == 'A' for s in SIT if t in SIT[s]))
tagtier = {}
for s, tg in SIT.items():
    for t in tg: tagtier[t] = SITINFO[s]['tier']
st['tier_B_total'] = sum(1 for t in tagtier.values() if t == 'B'); st['tier_A_total'] = sum(1 for t in tagtier.values() if t == 'A')
for n in (50, 100, 200): 
    cs = set(); [cs.update(CAND[(r['date'], r['page_id'])][0]) for r in rows[:n]]
    st['tierA_at_%d' % n] = sum(1 for t in cs if tagtier[t] == 'A'); st['tierB_at_%d' % n] = sum(1 for t in cs if tagtier[t] == 'B')
    st['situations_at_%d' % n] = len({(tuple(x['key']) if False else json.dumps(x['key'], ensure_ascii=False), x['part']) for r in rows[:n] for x in r['situations']})
# ---- cached-day test: does the site follow 2026 / Group B?
def site_key(p):
    ids = {r['id'] for r in p.get('resolved') or []}; pages = {r['page'] for r in p.get('resolved') or [] if r.get('page')}
    ok = okey(p.get('opening') or '')
    return {'ids': ids, 'pages': pages, 'ok': ok if len(ok) >= 5 else None}
yr = collections.defaultdict(lambda: [0, 0, 0]); yrs_all = collections.defaultdict(lambda: [0, 0])  # disputed situations: [match, total, ...]
rows_t = []; targ_hit = collections.Counter()
for d, v in F13.items():
    if d not in O: continue
    for p in v['parts']:
        part = p['part']
        if part not in PAGE: continue
        sk = site_key(p)
        if not (sk['ids'] or sk['pages'] or sk['ok']): continue
        key = KEY[d]; tags = []
        for d2 in BYKEY[key]:
            t = O[d2]['parts'].get(part)
            if not t: continue
            k = key_of(t)
            if k: tags.append((O[d2]['year'], d2, k))
        if len({y for y, _, _ in tags}) < 2: continue
        cl = clusters(key, part)
        disputed = len(cl) >= 2
        # weekday-keyed ordinary days (tier B) are excluded from the group test: another year's same-weekday day is a different pointer position
        if tier(key) == 'B': continue
        for y, d2, k in tags:
            m = same(sk, k)
            rows_t.append((d, part, y, m, disputed, k['status']))
res = {}
for disp in (True, False):
    for status in ('all', 'resolved'):
        by = collections.defaultdict(lambda: [0, 0])
        for d, part, y, m, dd, status_ in rows_t:
            if dd != disp or (status == 'resolved' and status_ != 'resolved'): continue
            by[y][1] += 1; by[y][0] += m
        ga = [sum(by[y][0] for y in by if y in GA), sum(by[y][1] for y in by if y in GA)]; gb = [sum(by[y][0] for y in by if y in GB), sum(by[y][1] for y in by if y in GB)]
        res['disputed=%s,tags=%s' % (disp, status)] = {'per_year': {y: by[y] for y in sorted(by)}, 'groupA': ga, 'groupB': gb, 'groupB_ex2026': [sum(by[y][0] for y in by if y in GB and y != 2026), sum(by[y][1] for y in by if y in GB and y != 2026)]}
st['cached_group_test'] = res
# cached 2026 dates and how many of the target situations/tags they touch
st['cached_dates'] = len([d for d in F13 if d in O]); st['cached_dates_not_in_oracle'] = len([d for d in F13 if d not in O])
# situation-level: for disputed situations seen on cached days: which year-set does the site equal (exactly)?
sig = collections.Counter(); seen = set()
for d, v in F13.items():
    if d not in O: continue
    for p in v['parts']:
        part = p['part']
        if part not in PAGE: continue
        sk = site_key(p); key = KEY[d]
        if tier(key) == 'B' or (d, part) in seen: continue
        seen.add((d, part))
        tags = []
        for d2 in BYKEY[key]:
            t = O[d2]['parts'].get(part); k = key_of(t) if t else None
            if k: tags.append((O[d2]['year'], k))
        if len({y for y, _ in tags}) < 3 or len(clusters(key, part)) < 2: continue
        eq = frozenset(y for y, k in tags if same(sk, k))
        sig['site=2026 only' if eq == {2026} else ('site matches B-years only (all of those with a tag)' if eq and eq <= GB and eq >= {y for y, _ in tags if y in GB} else ('site matches A-years only' if eq and eq <= GA and eq >= {y for y, _ in tags if y in GA} else ('site matches nobody' if not eq else 'other: ' + ','.join(map(str, sorted(eq))))))] += 1
st['cached_disputed_signatures'] = sig
json.dump(st, open(D6 + 'site_build/F21_stats.json', 'w'), ensure_ascii=False, indent=1, default=str)
print(json.dumps(st, ensure_ascii=False, indent=1, default=str))

# ---- second view: only situations where the 2026 directory prints NOTHING usable (site print is not predictable from 2026)
def has2026(key, part):
    for d in BYKEY[key]:
        if O[d]['year'] == 2026:
            t = O[d]['parts'].get(part)
            if t and key_of(t): return True
    return False
INF = {s for s in SIT if not has2026(*s)}
inf_tags = {t for s in INF for t in SIT[s]}
pred_tags = set(TAGCLS) - inf_tags
st2 = {'situations_with_2026_print': len(SIT) - len(INF), 'situations_without_2026_print': len(INF), 'tags_in_situations_with_2026_print': len(pred_tags), 'tags_without': len(inf_tags),
       'jashoo_tags_in_without': sum(1 for t in inf_tags if t.endswith('|jashoo'))}
def settles2(d, pg):
    out = set()
    for (key, part), tg in SIT.items():
        if key != KEY[d] or PAGE.get(part) != pg or (key, part) not in INF: continue
        out |= set(tg) if SITINFO[(key, part)]['tier'] == 'A' else {t for t in tg if t.startswith(d + '|')}
    return out
C2 = {c: settles2(*c) for c in CAND}; C2 = {c: s for c, s in C2.items() if s}
cov2 = set(); ord2 = []
for c in sorted(C2):  # cached pages first (free)
    if cached(*c): cov2 |= C2[c]
st2['cached_cov_inf'] = len(cov2)
while True:
    best = None
    for c, s in C2.items():
        if cached(*c) or c in ord2: continue
        g = len(s - cov2)
        if g <= 0: continue
        sc = (g, -YEARPREF[int(c[0][:4])], c[0], c[1])
        if best is None or sc > best[0]: best = (sc, c)
    if not best: break
    ord2.append(best[1]); cov2 |= C2[best[1]]
cum2 = set(); r2 = []
for c in sorted(C2):
    if cached(*c): cum2 |= C2[c]
for i, c in enumerate(ord2, 1):
    cum2 |= C2[c]; r2.append({'rank': i, 'date': c[0], 'page_id': c[1], 'tags_settled': sorted(C2[c]), 'cumulative_tags': len(cum2)})
for n in (50, 100, 200): st2['inf_cum_at_%d' % n] = r2[min(n, len(r2)) - 1]['cumulative_tags']
st2['inf_total_pages'] = len(r2); st2['inf_cum_all'] = r2[-1]['cumulative_tags']
st2['inf_years_100'] = collections.Counter(int(r['date'][:4]) for r in r2[:100])
J = json.load(open(D6 + 'site_build/F21_site_dates.json')); J['informative_only_requests'] = r2; J['informative_only_note'] = 'situations where the 2026 directory prints no usable tag; the site print there is not predictable from the 2026 directory'
json.dump(J, open(D6 + 'site_build/F21_site_dates.json', 'w'), ensure_ascii=False, indent=1)
S = json.load(open(D6 + 'site_build/F21_stats.json')); S['informative'] = st2; json.dump(S, open(D6 + 'site_build/F21_stats.json', 'w'), ensure_ascii=False, indent=1, default=str)
print(json.dumps(st2, ensure_ascii=False, indent=1, default=str))
