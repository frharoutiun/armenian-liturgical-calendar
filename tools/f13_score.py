#!/usr/bin/env python3
"""F13: score the owner's hymn-inheritance rules and the shipped engine against what sacredtradition.am prints, per part.
Inputs: F13_site_days.json (tools/f13_parse.py), engine dump (node tools/f13_dump.mjs), directories_v4/oracle.json (what the printed 2026 directory LISTS), hymn corpus.
Outputs: merges 'directory','engine','scores' into F13_site_days.json (rows) and writes F13_SITE_MATCHED_REPORT.md.   python3 tools/f13_score.py"""
import json, os, re, sys, subprocess, collections, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import f13_parse as P
D = P.D; SB = D + '/output/site_build'
S = json.load(open(SB + '/F13_site_days.json')); DAYS = S['days']
ORA = json.load(open(D + '/output/directories_v4/oracle.json'))['days']
ENG = json.loads(subprocess.run(['node', 'tools/f13_dump.mjs'], capture_output=True, text=True, cwd=P.W).stdout)
CORP = P.corpus(); BYID = {r['id']: r for r in CORP}
SEQ = ['orhnutyun', 'harts', 'metsatsutse', 'voghormya', 'der_hergnits', 'mankunk', 'jashoo', 'hampartsi']
SERVICE_OF = {'orhnutyun': 'matins', 'harts': 'lauds', 'metsatsutse': 'lauds', 'voghormya': 'lauds', 'der_hergnits': 'lauds', 'mankunk': 'lauds', 'hampartsi': 'vespers'}
SCORED = [p for p in SEQ if p != 'jashoo']
def sub_of(abbr, full):
    """directory abbreviation (Մրտ, Ապշ, Յար, Հմբ) is an ordered subsequence of a word of the printed kind (initial letter anchored)."""
    full = [w.lower() for w in re.findall(r'[^\s\.,։:]+', full or '')]; toks = [t.lower() for t in re.findall(r'[^\s\.,։:]+', abbr or '')]
    def ok(t, w):
        if t == w: return True
        if not w or t[0] != w[0]: return False
        i = 0
        for ch in w:
            if i < len(t) and ch == t[i]: i += 1
        return i == len(t)
    return bool(toks) and all(any(ok(t, w) for w in full) for t in toks)
def same_kind(a, b):
    if not a or not b: return True
    return sub_of(a, b) or sub_of(b, a) or P.ak(a) == P.ak(b)
def tag_match(pred, site):
    """strict: same mode, and series / kind equal where both are printed; loose: same mode."""
    loose = bool(pred.get('mode')) and pred.get('mode') == site.get('mode')
    strict = loose and (not pred.get('series') or not site.get('series') or pred['series'] == site['series']) and same_kind(pred.get('kind'), site.get('kind'))
    return strict, loose
def directory_parts(iso):
    o = ORA.get(iso, {}).get('parts', {}); out = {}
    for k, v in o.items():
        if '#' in k: continue
        for part in k.split('+'):
            if part in SEQ and part not in out:
                r = v.get('resolution') or {}
                out[part] = {'mode': v.get('mode'), 'kind': v.get('kind'), 'series': v.get('series_no'), 'incipit': v.get('incipit_text'), 'hymn_id': r.get('hymn_id') if r.get('status') == 'resolved' else None, 'tag': v.get('tag_verbatim')}
    return out
def predict(listed, rule2, skipj=False, only_from=None):
    """chain: every unlisted part inherits (mode, kind, series) from its predecessor. rule2: Voghormya and Der Hergnits follow the Harts. returns {part: (desc, listed?)}"""
    desc = {}; prev = None
    for X in SEQ:
        if X in listed: desc[X] = (listed[X], True); prev = X; continue
        pred_of = prev
        if rule2 and X in ('voghormya', 'der_hergnits') and 'harts' in desc: pred_of = 'harts'
        if skipj and X == 'hampartsi':
            pred_of = next((p for p in reversed(SEQ[:SEQ.index(X)]) if p != 'jashoo' and p in desc), pred_of)
        if pred_of and pred_of in desc: desc[X] = ({k: desc[pred_of][0].get(k) for k in ('mode', 'kind', 'series')}, False)
        else: desc[X] = (None, False)
        if desc[X][0] is not None or True: prev = X if desc[X][0] else prev
    return desc
GL = [('Գ', 'Դ'), ('Ձ', 'Կ'), ('Ա', 'Բ')]
def glyph_confusable(a, b):
    if not a or not b or a == b: return False
    a1, a2, b1, b2 = a[0], a[1], b[0], b[1]
    pairs = lambda x, y: any({x, y} == set(p) for p in GL)
    return (a2 == b2 and pairs(a1, b1)) or (a1 == b1 and pairs(a2, b2))
def engine_check(iso, part, site):
    e = (ENG.get(iso) or {}).get('parts', {}).get(part); res = {'engine_hymns': []}
    if not e or not e['hymns']:
        res.update(strict=False, loose=False, mode_only=False, cause='engine has no hymn for this part'); return res
    hy = e['hymns']; res['engine_hymns'] = [{'id': h.get('id'), 'canon': h.get('canon'), 'incipit': (h.get('inc') or ''), 'mode': h.get('mode'), 'page': h.get('page')} for h in hy[:6]]; res['engine_source'] = e.get('source')
    sids = {r['id'] for r in site['resolved']}; scanons = {r['canon'] for r in site['resolved']}
    def hit(h): return h.get('id') in sids or P.same_open(site['opening'], (h.get('inc') or ''))
    first = hy[0]; strict = hit(first)
    loose = strict or any(hit(h) for h in hy) or (first.get('canon') in scanons and first.get('mode') == site.get('mode'))
    res.update(strict=strict, loose=loose, mode_only=first.get('mode') == site.get('mode'))
    if not strict:
        if not site['resolved']: cause = 'site opening not found in the corpus (source disagreement / no matching hymn)'
        elif any(hit(h) for h in hy): cause = 'site hymn is in the engine part but not first'
        elif first.get('mode') != site.get('mode'):
            cause = 'mode glyph confusion (%s vs %s)' % (first.get('mode'), site.get('mode')) if glyph_confusable(first.get('mode'), site.get('mode')) else 'different mode (%s vs %s)' % (first.get('mode'), site.get('mode'))
        elif first.get('canon') in scanons: cause = 'same canon, different hymn'
        elif not any(r['part'] == part for r in site['resolved']): cause = 'no hymn of that type in the site\'s canon'
        else: cause = 'different canon'
        res['cause'] = cause
    return res
rows = []; cls_n = collections.Counter()
for iso, d in sorted(DAYS.items()):
    e = ENG.get(iso) or {}; listed = directory_parts(iso); d['directory'] = listed
    printed = {}
    for s in d['parts']:
        if s['part'] in SCORED and s['occurrence'] == 1: printed[s['part']] = s
    d['engine_summary'] = {'weekday': e.get('wd'), 'mode': e.get('mode'), 'kind': e.get('ck'), 'name': e.get('name'), 'fasting': e.get('fasting')}
    only_orh = [p for p in listed if p in SCORED] == ['orhnutyun']
    d['listed_only_orhnutyun'] = only_orh
    variants = {'R1': predict(listed, False), 'R12': predict(listed, True), 'R12skipj': predict(listed, True, True)}
    for part in SCORED:
        svc = SERVICE_OF[part]
        if svc not in d['pages']: continue
        s = printed.get(part)
        row = {'date': iso, 'weekday': d['weekday'], 'service': svc, 'part': part, 'site_prints': bool(s), 'directory_lists': part in listed, 'commemoration_engine': e.get('name'), 'engine_kind': e.get('ck'), 'site_titles': d['titles']}
        if s:
            row.update(site_tag=s['tag'], site_mode=s['mode'], site_series=s['series'], site_kind=s['kind'], site_opening=s['opening'], site_resolved=s['resolved'][:4], site_ambiguous=s['ambiguous'])
            if part in listed:
                st, lo = tag_match(listed[part], s); row['directory_vs_site'] = {'strict': st, 'loose': lo, 'directory_tag': listed[part]['tag']}
            for vn, v in variants.items():
                dd, was_listed = v[part]
                if was_listed or dd is None: continue
                st, lo = tag_match(dd, s); row.setdefault('rules', {})[vn] = {'strict': st, 'loose': lo, 'predicted': dd}
            if only_orh and part != 'orhnutyun':
                for vn in ('R1', 'R12'):
                    dd, was_listed = variants[vn][part]
                    if dd: st, lo = tag_match(dd, s); row.setdefault('rule3', {})[vn] = {'strict': st, 'loose': lo}
            row['engine'] = engine_check(iso, part, s)
        else:
            eh = ((e.get('parts') or {}).get(part) or {}).get('hymns') or []
            row['engine_supplies'] = [{'incipit': (h.get('inc') or ''), 'mode': h.get('mode')} for h in eh[:2]]
        rows.append(row)
    cls = (e.get('ck'), d['weekday'])
for iso, d in DAYS.items(): d['rows'] = [r for r in rows if r['date'] == iso]
S['scores_built'] = datetime.datetime.now().isoformat(timespec='seconds')
json.dump(S, open(SB + '/F13_site_days.json.tmp', 'w'), ensure_ascii=False, indent=1); os.replace(SB + '/F13_site_days.json.tmp', SB + '/F13_site_days.json')
# ---- aggregate
def ct(rs, f):
    n = len(rs); return (sum(1 for r in rs if f(r)), n)
def fm(a): return '%d/%d' % a if a[1] else '-'
out = []
W = out.append
W('# F13 site-matched report (candidate rules, not shipped)\n')
alld = [d for d in DAYS.values()]
both = [d for d in alld if {'matins', 'lauds', 'vespers'} <= set(d['pages'])]
W('Generated %s. Source: sacredtradition.am cached pages (output/reference/sacredtradition_cache/f9). Days cached: %d; with Matins+Lauds+Vespers: %d; Matins %d, Lauds %d, Vespers %d.' % (S['scores_built'], len(alld), len(both), sum('matins' in d['pages'] for d in alld), sum('lauds' in d['pages'] for d in alld), sum('vespers' in d['pages'] for d in alld)))
W('Directory = the printed 2026 directory (output/directories_v4/oracle.json), i.e. what is LISTED; the site prints every part. Tag-level scoring: strict = same mode and, where both print them, same series letter and compatible kind word; loose = same mode. Jashoo (Chashu): the sacredtradition hours pages print no Jashoo sharagan, so n=0 for it; it is only used as a chain link.\n')
W('## 1. What the site prints versus what the directory lists\n')
W('| part | site prints | of which directory lists | directory omits | site absent | directory lists but site absent |')
W('|---|---|---|---|---|---|')
for part in SCORED:
    rs = [r for r in rows if r['part'] == part]
    pr = [r for r in rs if r['site_prints']]; ab = [r for r in rs if not r['site_prints']]
    W('| %s | %d | %d | %d | %d | %d |' % (part, len(pr), sum(r['directory_lists'] for r in pr), sum(not r['directory_lists'] for r in pr), len(ab), sum(r['directory_lists'] for r in ab)))
W('\n## 2. Directory-listed hymn against site (source agreement; ceiling for any rule)\n')
W('| part | n | strict | loose |'); W('|---|---|---|---|')
for part in SCORED:
    rs = [r for r in rows if r['part'] == part and 'directory_vs_site' in r]
    W('| %s | %d | %s | %s |' % (part, len(rs), fm(ct(rs, lambda r: r['directory_vs_site']['strict'])), fm(ct(rs, lambda r: r['directory_vs_site']['loose']))))
W('\n## 3. Inheritance rules on the parts the directory OMITS (site prints them)\n')
W('R1 = omitted part follows the previous part in sequence (Orhnutyun, Harts, Metsatsutse, Voghormya, Der Hergnits, Mankunk, Jashoo, Hampartsi); R1+2 = Voghormya and Der Hergnits follow the Harts instead; R1+2/skipJ = also Hampartsi skips Jashoo. Inheritance means: same mode, series and kind as the predecessor.\n')
W('| part | n omitted | R1 strict | R1 loose | R1+2 strict | R1+2 loose | R1+2/skipJ strict | R1+2/skipJ loose |'); W('|---|---|---|---|---|---|---|---|')
for part in SCORED:
    rs = [r for r in rows if r['part'] == part and r['site_prints'] and not r['directory_lists']]
    cells = []
    for vn in ('R1', 'R12', 'R12skipj'):
        rv = [r for r in rs if vn in r.get('rules', {})]
        cells += [fm(ct(rv, lambda r: r['rules'][vn]['strict'])), fm(ct(rv, lambda r: r['rules'][vn]['loose']))]
    W('| %s | %d | %s |' % (part, len(rs), ' | '.join(cells)))
r3 = [r for r in rows if 'rule3' in r]
W('\nRule 3 (only the Orhnutyun listed, everything follows in line from it): days of that kind in the sample: %d (parts scored: %d).' % (len({r['date'] for r in r3}), len(r3)))
if r3:
    W('\n| part | n | R1 strict | R1 loose | R1+2 strict | R1+2 loose |'); W('|---|---|---|---|---|---|')
    for part in SCORED[1:]:
        rs = [r for r in r3 if r['part'] == part]
        if rs: W('| %s | %d | %s | %s | %s | %s |' % (part, len(rs), fm(ct(rs, lambda r: r['rule3']['R1']['strict'])), fm(ct(rs, lambda r: r['rule3']['R1']['loose'])), fm(ct(rs, lambda r: r['rule3']['R12']['strict'])), fm(ct(rs, lambda r: r['rule3']['R12']['loose']))))
W('\n## 4. Shipped engine against the site, per part (all printed parts / only parts the directory omits)\n')
W('strict = the engine\'s first hymn is the printed hymn (same hymn id, or same opening); loose = any engine hymn of the part is it, or same canon and mode; mode = engine first hymn has the printed mode.\n')
W('| part | n | strict | loose | mode | n omitted-by-directory | strict | loose | mode |'); W('|---|---|---|---|---|---|---|---|---|')
for part in SCORED:
    rs = [r for r in rows if r['part'] == part and r['site_prints']]; om = [r for r in rs if not r['directory_lists']]
    W('| %s | %d | %s | %s | %s | %d | %s | %s | %s |' % (part, len(rs), fm(ct(rs, lambda r: r['engine']['strict'])), fm(ct(rs, lambda r: r['engine']['loose'])), fm(ct(rs, lambda r: r['engine']['mode_only'])), len(om), fm(ct(om, lambda r: r['engine']['strict'])), fm(ct(om, lambda r: r['engine']['loose'])), fm(ct(om, lambda r: r['engine']['mode_only']))))
W('\n### Engine miss causes\n')
cc = collections.Counter(); 
for r in rows:
    if r['site_prints'] and not r['engine']['strict']: cc[(r['part'], re.sub(r' \(.*\)', '', r['engine']['cause']))] += 1
W('| part | cause | count |'); W('|---|---|---|')
for (p, c), n in sorted(cc.items()): W('| %s | %s | %d |' % (p, c, n))
W('\n### Every engine strict miss\n'); W('| date | wd | part | listed by directory | site tag | site opening | engine first hymn | cause |'); W('|---|---|---|---|---|---|---|---|')
for r in rows:
    if r['site_prints'] and not r['engine']['strict']:
        eh = r['engine']['engine_hymns'][:1]
        W('| %s | %s | %s | %s | %s | %s | %s | %s |' % (r['date'], r['weekday'], r['part'], 'yes' if r['directory_lists'] else 'no', (r['site_tag'] or '')[:50], r['site_opening'][:30], ('%s %s p%s' % (eh[0]['incipit'][:28], eh[0]['mode'], eh[0]['page'])) if eh else '-', r['engine']['cause']))
W('\n## 5. Every rule miss (R1+2, strict) with cause\n'); W('| date | wd | part | directory lists | predicted (mode/kind/series) | site tag | cause |'); W('|---|---|---|---|---|---|---|')
for r in rows:
    v = r.get('rules', {}).get('R12')
    if v and not v['strict']:
        p = v['predicted']; why = 'different mode' + (' (glyph confusion)' if glyph_confusable(p.get('mode'), r['site_mode']) else '') if p.get('mode') != r['site_mode'] else 'same mode, different series/kind'
        W('| %s | %s | %s | no | %s/%s/%s | %s | %s |' % (r['date'], r['weekday'], r['part'], p.get('mode'), p.get('kind') or '-', p.get('series') or '-', (r['site_tag'] or '')[:55], why))
W('\n## 6. Parts the site does NOT print (days with that service cached)\n'); W('| date | wd | service | part | directory lists it | engine supplies it | site/engine commemoration |'); W('|---|---|---|---|---|---|---|')
for r in rows:
    if not r['site_prints']:
        W('| %s | %s | %s | %s | %s | %s | %s |' % (r['date'], r['weekday'], r['service'], r['part'], 'yes' if r['directory_lists'] else 'no', 'yes: %s' % r['engine_supplies'][0]['incipit'][:25] if r['engine_supplies'] else 'no', ' / '.join(r['site_titles'])[:70] + ' | ' + (r['engine_kind'] or '')))
# patterns: mankunk absence by weekday
W('\n## 7. Pattern tables\n')
for part in ('mankunk', 'metsatsutse', 'voghormya', 'der_hergnits', 'harts', 'hampartsi'):
    c = collections.defaultdict(lambda: [0, 0])
    for r in rows:
        if r['part'] == part: c[r['weekday']][0 if r['site_prints'] else 1] += 1
    W('- %s printed/absent by weekday: %s' % (part, ', '.join('%s %d/%d' % (w, a, b) for w, (a, b) in sorted(c.items()))))
open(SB + '/F13_SITE_MATCHED_REPORT.md.tmp', 'w').write('\n'.join(out) + '\n'); os.replace(SB + '/F13_SITE_MATCHED_REPORT.md.tmp', SB + '/F13_SITE_MATCHED_REPORT.md')
print('rows', len(rows)); print('\n'.join(out[:60]))
