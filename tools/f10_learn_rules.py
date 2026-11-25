#!/usr/bin/env python3
"""F10: build data/calendar/ordinary_sets.json (hymns by rule: class of day, weekday, mode, season) from the printed directories.
   python3 tools/f10_learn_rules.py [--train 2013,2016,...] [--out path] [--parts mankunk,...] [--minsup 3] [--minpur 0.8]
Never per day: a rule is a context and the hymn the directories print in it; a context is kept only when the same hymn is printed in >= minpur of its days.
"""
import json, re, sys, collections, argparse, os
D = os.environ.get('F10_DONATSOOYTS', '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization')
ap = argparse.ArgumentParser(); ap.add_argument('--train', default=''); ap.add_argument('--out', default='data/calendar/ordinary_sets.json')
ap.add_argument('--parts', default='harts,metsatsutse,mankunk,jashoo,hampartsi'); ap.add_argument('--minsup', type=int, default=3); ap.add_argument('--minpur', type=float, default=0.8)
ap.add_argument('--engine', default='', help='f9_compare --off --out file for the training years: lets a leaf override a hymn the Tonatsoyts names when the rule is clearly better')
ap.add_argument('--regime', action='store_true', help='build only the Hador weekday regime (R-WED-ORDINARY, R-FRI-ORDINARY): ordinary fast Wednesdays and Fridays outside Lent, keys weekday and mode only')
ap.add_argument('--no-regime', action='store_true', help='leave out of the learned table what the weekday regime covers')
ap.add_argument('--skip-cls', default=''); ap.add_argument('--only-cls', default='')
a = ap.parse_args()
F = json.load(open(D + '/output/audit/f10_features.json'))
HI = json.load(open('data/calendar/hymn_index.json'))
SEC = {x['id']: x for x in HI['sections']}
def armk(x): return re.sub(r'[^ա-և]', '', (x or '').lower().replace('ու', 'ւ').replace('ը', ''))
PARTWORD = {'mankunk': 'մանկունք', 'jashoo': 'ճաշու', 'hampartsi': 'համբարձի', 'harts': 'հարց', 'metsatsutse': 'մեծացուսցէ'}
def hymn_for(part, incipit, mode):
    k = armk(incipit)[:9]
    c = [h for h in HI['hymns'] if h.get('key') and (h['key'].startswith(k[:7]) or k.startswith(h['key'][:7])) and len(h['key']) >= 6]
    if mode: c2 = [h for h in c if h.get('mode') == mode]; c = c2 or c
    # a generic section of the book (by mode or weekday) outranks a feast canon that happens to reuse the opening
    def score(h):
        sec = SEC.get(h.get('canon') or h['section']) or {}; t = armk(sec.get('title'))
        return (sec.get('kind') in ('generic_by_mode', 'generic_by_weekday'), PARTWORD[part] in t, bool(h.get('ref_listed')), -h['pages'][0])
    c.sort(key=score, reverse=True)
    return c
train = set(int(x) for x in a.train.split(',') if x) or set(f['year'] for f in F.values())
parts = a.parts.split(',')
def tkey(x): return re.sub(r'[^ա-և]', '', (x or '').lower().replace('ու', 'ւ').replace('ը', ''))[:5]
def key(t):
    if a.regime and t['part'] != 'harts': return tkey(t.get('incipit')) or None   # the same opening printed at several places of the book is one hymn for the regime
    # a Harts tag printed with kind + mode + series number names one place in the book's series even when its opening is shared by several hymns
    if t['part'] == 'harts' and t.get('series') and t.get('mode') and t.get('kind'): return 'S|%s|%s|%s' % (t['kind'][:3], t['mode'], t['series'])
    return t.get('hymnId')
def season(iso, f):
    eo = f['eo']; md = iso[5:]
    if eo is not None and -48 <= eo <= -1: return 'lent'
    if eo is not None and 0 <= eo <= 49: return 'easter'
    if '11-16' <= md <= '12-24': return 'advent'
    return 'ord'
def cls(f):
    k = (f['ck'][0].split(':')[0] if f['ck'] else 'none')
    return k + ('|sun' if f['wd'] == 'Sun' else '') + '|' + (f['fast'] or '')
KS_REGIME_BY_CLASS = {'saint_day': [('cat', 'mode')]}
KS_REGIME = {'jashoo': [('wd',)], 'mankunk': [('fri', 'mode')], 'hampartsi': [('fri', 'mode')], 'orhnutyun': [('mode',)], 'metsatsutse': [('mode',)]}   # Mankunk and Hampartsi: the hymn of the day's mode, on Fridays the Cross Mankunk
KS = [(), ('wd',), ('mode',), ('wd', 'mode'), ('eo',), ('eo', 'cat'), ('cat',), ('cat', 'mode'), ('cat', 'wd'), ('season',), ('season', 'wd'), ('season', 'mode'), ('season', 'wd', 'mode'), ('cat', 'wd', 'mode'), ('cat', 'season', 'mode')]
SERIES_HYMN = collections.defaultdict(collections.Counter)
for iso, f in F.items():
    for t in f['tags']:
        if t['part'] == 'harts' and t.get('series') and t.get('mode') and t.get('kind') and t.get('hymnId') and t.get('status') in ('resolved', 'page_only'):
            SERIES_HYMN['S|%s|%s|%s' % (t['kind'][:3], t['mode'], t['series'])][t['hymnId']] += 1
def series_hymn(k):
    c = SERIES_HYMN.get(k)
    if not c: return None
    h, n = c.most_common(1)[0]
    return h if n >= 2 and n / sum(c.values()) >= 0.6 else None
ENG = {}
if a.engine:
    for r in json.load(open(a.engine))['rows']: ENG[(r['date'], r['part'])] = r['result'] in ('id_first', 'page_first')
REGIME_CLS = {'fast_weekday|fast', 'ferial|fast'}
def regime_class(ft, f, part):
    """The days a Hador rule governs: ordinary fast days (Mankunk, Jashoo, Hampartsi), days with no canon of their own and plain Sundays (Orhnutyun: the tone set of the day's mode, pp.210-226), martyrs' days (Orhnutyun of the martyrs by mode)."""
    if part in ('mankunk', 'jashoo', 'hampartsi'):
        wds = ('Wed', 'Fri') if part == 'jashoo' else ('Mon', 'Tue', 'Wed', 'Thu', 'Fri')   # Hador 1: Wednesday «Փառաբանութիւն», Friday «Որ անսկիզբն»; Mankunk / Hampartsi follow the day's mode
        if ft['cls'] in REGIME_CLS and ft['wd'] in wds and not (f['eo'] is not None and (-48 <= f['eo'] <= 49)): return 'ordinary_fast'
    # (tried in round 5: a pure (category, mode) rule for saints' days: -404 net tags against the learned table; not shipped)
    if part == 'metsatsutse' and ft['cls'] == 'sunday|sun|not_fast': return 'sunday_metsatsutse'   # the Mother-of-God hymn of a plain Sunday by the day's mode
    if part == 'orhnutyun':
        if ft['cls'] in ('ferial|not_fast', 'sunday|sun|not_fast'): return 'tone_set_day'
        if ft['cls'] == 'saints_group|not_fast' and ft.get('cat', '') == 'martyr' and ft['wd'] != 'Sun': return 'martyrs_day'
    return None
def in_regime(ft, f, part): return regime_class(ft, f, part) is not None
S = collections.defaultdict(list)
for iso, f in F.items():
    if f['year'] not in train: continue
    ft = {'cls': cls(f), 'wd': f['wd'], 'mode': f['dayMode'], 'season': season(iso, f), 'fri': 'Fri' if f['wd'] == 'Fri' else 'notFri', 'cat': f.get('cat', ''), 'eo': (f['eo'] if f['eo'] is not None and -70 <= f['eo'] <= 56 else None)}
    for t in f['tags']:
        if t['part'] in parts and ((t.get('hymnId') and t.get('status') in ('resolved', 'page_only')) or key(t)) and not (a.regime and t['part'] != 'harts' and not t.get('incipit')):
            if a.regime and not in_regime(ft, f, t['part']): continue
            if t['part'] == 'orhnutyun' and not a.regime and ft['cls'].endswith('|fast'): continue   # fast days: the F9 penitential / martyrs series (the oracle resolves «Հայր բազումողորմ» to the Harts p96, not to the Orhnutyun p87)
            if a.no_regime and in_regime(ft, f, t['part']): continue
            if a.skip_cls and ft['cls'] in a.skip_cls.split(';'): continue
            if a.only_cls and ft['cls'] not in a.only_cls.split(';'): continue
            t = dict(t, _date=iso); ft2 = dict(ft, cls=regime_class(ft, f, t['part'])) if a.regime else ft; S[(t['part'], ft2['cls'])].append((ft2, t))   # regime: both classes of ordinary fast days are one pool
rules = []
for (part, c), L in sorted(S.items()):
    remaining = list(L); leaves_out = []
    for ks in ((KS_REGIME_BY_CLASS.get(c) or KS_REGIME[part]) if a.regime else KS):          # simplest context first; a tag is explained by the simplest context in which its hymn is the usual one
        groups = collections.defaultdict(list)
        for ft, t in remaining: groups[tuple(ft[x] for x in ks)].append((ft, t))
        done = set()
        for lf, items in groups.items():
            ts = [t for _, t in items]
            cnt = collections.Counter(key(t) for t in ts); k, n = cnt.most_common(1)[0]; sz = len(ts)
            if sz >= a.minsup and n / sz >= a.minpur:
                members = [t for t in ts if key(t) == k]
                raw = collections.Counter(re.sub(r'\s+', ' ', t['incipit']).strip() for t in members).most_common(1)[0][0]
                mode = collections.Counter(t['mode'] for t in members if t['mode']).most_common(1)
                if a.regime and part != 'harts':
                    hid = collections.Counter(t.get('hymnId') for t in members if t.get('hymnId')).most_common(1)
                    hid = hid[0][0] if hid else None
                else: hid = series_hymn(k) if str(k).startswith('S|') else k
                if not hid: continue
                cand = [h for h in HI['hymns'] if h['id'] == hid]
                eok = sum(1 for t in ts if ENG.get((t['_date'], t['part']))) if ENG else None
                leaves_out.append({'keys': list(ks), 'when': dict(zip(ks, lf)), 'hymnId': cand[0]['id'] if cand else None, 'page': cand[0]['pages'][0] if cand else None, 'alts': [x['id'] for x in cand[1:4]],
                                   'hymn': {'incipit': raw, 'mode': mode[0][0] if mode else None}, 'n': n, 's': sz, 'engine_ok': eok, 'override': bool(ENG) and n > eok + max(2, 0.1 * sz)})
                done.add(lf)
        remaining = [(ft, t) for ft, t in remaining if tuple(ft[x] for x in ks) not in done]
    if leaves_out:
        rules.append({'id': (f'R-{"WED" if False else "HADOR-REGIME"}-{part.upper()}-{c}' if a.regime else f'R-ORD-{part.upper()}-{c}'), 'part': part, 'cls': c, 'leaves': leaves_out, 'covers': sum(l['n'] for l in leaves_out), 'of': len(L)})
out = {'schema': 'ordinary-sets/1', 'built_from': 'printed directories ' + ','.join(str(y) for y in sorted(train)), 'min_support': a.minsup, 'min_purity': a.minpur, 'rules': rules}
open(a.out + '.tmp', 'w').write(json.dumps(out, ensure_ascii=False, indent=0)); os.replace(a.out + '.tmp', a.out)
print('rules', len(rules), 'leaves', sum(len(r['leaves']) for r in rules), '->', a.out)
