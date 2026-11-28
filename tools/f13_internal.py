#!/usr/bin/env python3
"""F13: inheritance tested on the SITE's own prints (no directory needed): does part X carry the mode (and series) of its predecessor? Appends section 8 to F13_SITE_MATCHED_REPORT.md.
Also: absence patterns of Mankunk / Hampartsi by weekday and commemoration kind."""
import json, collections, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import f13_parse as P
SB = P.D + '/output/site_build'; S = json.load(open(SB + '/F13_site_days.json'))['days']
ENG = {}
for iso, d in S.items():
    ENG[iso] = d.get('engine_summary', {})
def pr(d):
    o = {}
    for s in d['parts']:
        if s['occurrence'] == 1 and s['part'] not in o: o[s['part']] = s
    return o
def same(a, b, strict):
    if not a['mode'] or a['mode'] != b['mode']: return False
    return not strict or not a['series'] or not b['series'] or a['series'] == b['series']
PAIRS = [('harts', 'orhnutyun'), ('metsatsutse', 'harts'), ('voghormya', 'metsatsutse'), ('voghormya', 'harts'), ('der_hergnits', 'voghormya'), ('der_hergnits', 'metsatsutse'), ('der_hergnits', 'harts'), ('mankunk', 'der_hergnits'), ('mankunk', 'harts'), ('mankunk', 'orhnutyun'), ('hampartsi', 'mankunk'), ('hampartsi', 'harts'), ('hampartsi', 'orhnutyun')]
out = ['\n## 8. Inheritance inside the site\'s own prints (all cached days; X carries the mode of its predecessor)\n', '| X | predecessor | n | same mode | same mode+series |', '|---|---|---|---|---|']
res = {}
for x, p in PAIRS:
    n = m = ms = 0
    for iso, d in S.items():
        o = pr(d)
        if x in o and p in o:
            n += 1; m += same(o[x], o[p], False); ms += same(o[x], o[p], True)
    res[(x, p)] = (n, m, ms); out.append('| %s | %s | %d | %d (%s) | %d (%s) |' % (x, p, n, m, '%d%%' % (100 * m // n) if n else '-', ms, '%d%%' % (100 * ms // n) if n else '-'))
# series of Harts/Vogh/DerH equal?
c = collections.Counter(); 
for iso, d in S.items():
    o = pr(d)
    if all(k in o for k in ('harts', 'voghormya', 'der_hergnits')):
        h, v, t = o['harts'], o['voghormya'], o['der_hergnits']
        c['n'] += 1; c['vogh=harts mode'] += v['mode'] == h['mode']; c['dh=harts mode'] += t['mode'] == h['mode']; c['vogh=dh mode'] += v['mode'] == t['mode']
        c['kind vogh=harts'] += P.ak(v['kind']) == P.ak(h['kind']); c['kind dh=harts'] += P.ak(t['kind']) == P.ak(h['kind'])
out.append('\nDays with Harts+Voghormya+Der Hergnits printed: %s' % dict(c))
# when Vogh/DerH differ from Harts: what do they equal?
dif = []
for iso, d in sorted(S.items()):
    o = pr(d)
    if all(k in o for k in ('harts', 'metsatsutse', 'voghormya', 'der_hergnits')):
        h, m_, v, t = o['harts'], o['metsatsutse'], o['voghormya'], o['der_hergnits']
        if v['mode'] != h['mode'] or t['mode'] != h['mode']:
            dif.append('%s %s harts %s | mets %s | vogh %s | dh %s | %s' % (iso, d['weekday'], h['mode'], m_['mode'], v['mode'], t['mode'], (ENG.get(iso, {}).get('name') or '')[:40]))
out.append('\nDays where Voghormya or Der Hergnits differ in mode from the Harts (%d):\n' % len(dif)); out += ['- ' + x for x in dif]
# absence
out.append('\n### Absence of Mankunk and Hampartsi\n'); out.append('| date | wd | missing | site titles | engine kind | engine name |'); out.append('|---|---|---|---|---|---|')
for iso, d in sorted(S.items()):
    o = pr(d)
    for part, svc in (('mankunk', 'lauds'), ('hampartsi', 'vespers')):
        if svc in d['pages'] and part not in o:
            e = ENG.get(iso, {}); out.append('| %s | %s | %s | %s | %s | %s |' % (iso, d['weekday'], part, ' / '.join(d['titles'])[:60], e.get('kind'), (e.get('name') or '')[:40]))
for part, svc in (('mankunk', 'lauds'), ('hampartsi', 'vespers')):
    c = collections.defaultdict(lambda: [0, 0])
    for iso, d in S.items():
        if svc in d['pages']: c[d['weekday']][0 if part in pr(d) else 1] += 1
    out.append('\n%s printed/absent by weekday: %s' % (part, ', '.join('%s %d/%d' % (w, a, b) for w, (a, b) in sorted(c.items()))))
p = SB + '/F13_SITE_MATCHED_REPORT.md'; t = open(p).read()
if '## 8.' in t: t = t[:t.index('\n## 8.')]
open(p + '.tmp', 'w').write(t + '\n'.join(out) + '\n'); os.replace(p + '.tmp', p)
print('\n'.join(out[:40]))
