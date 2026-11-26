#!/usr/bin/env python3
"""Round 14b: secondary situation keys. A day without a rule under its primary key (eo window / label / fixed date) may have one under 'ex:<Easter offset>' (movable cycles outside the window: Vardavar, Dormition,
Cross, Advent fasts keep the same offset every year) or 'wd:<fixed date>' (fixed date only). Leave-one-year-out on the days with no primary rule.
  python3 tools/f21_tiers.py engine.json"""
import sys, json, collections, os, datetime
sys.path.insert(0, os.path.dirname(__file__))
import f18_situation as S
raw = S.raw; E = S.E; O = S.O
def key2(d, kind):
    e = E.get(d); eo = raw[d].get('easter_offset')
    if not e or eo is None: return None
    if kind == 'ex': return None if -70 <= eo <= 56 else f'ex:{eo}'
    if kind == 'md': return f'md:{d[5:]}'
    if kind == 'wk': return f"wk:{e['wd']}|{S.armkey(e['name'])[:20]}"
    if kind == 'fn':   # weekday + label of the Sunday that ends this week (round 14c: Fridays near Dormition, Cross and Presentation Sundays)
        dt = datetime.date.fromisoformat(d); n = E.get((dt + datetime.timedelta(days=(6 - dt.weekday()) % 7)).isoformat())
        return f"fn:{e['wd']}|{S.armkey(n['name'])[:24]}" if n else None
def learn2(years, minsup, kind, parts):
    pr = collections.defaultdict(list)
    for d, v in O.items():
        if v['year'] not in years: continue
        k = key2(d, kind)
        if not k: continue
        for p in parts:
            t = v['parts'].get(p)
            if t and t['ids']: pr[(k, p)].append((v['year'], t))
    tab = {}
    for (k, p), lst in pr.items():
        if len({y for y, _ in lst}) < minsup: continue
        cand = collections.Counter(i for _, t in lst for i in t['ids'])
        for h, n in cand.most_common():
            sm = [(y, t) for y, t in lst if S.same(t, h)]
            if len(sm) == len(lst) and len({y for y, _ in sm}) >= minsup: tab[(k, p)] = h; break
    return tab
if __name__ == '__main__':
    parts = ['orhnutyun', 'harts', 'jashoo', 'hampartsi', 'mankunk']
    for kind in ('ex', 'md', 'wk'):
        for minsup in (3, 4):
            tot = collections.defaultdict(collections.Counter)
            for y in S.YEARS:
                tr = [z for z in S.YEARS if z != y]
                prim = S.learn(tr, 3, parts, ambiguous=True); t2 = learn2(tr, minsup, kind, parts)
                for d, v in O.items():
                    if v['year'] != y: continue
                    k1 = S.key_of(d); k2 = key2(d, kind)
                    if not k2: continue
                    for p in parts:
                        t = v['parts'].get(p)
                        if not t or (k1, p) in prim: continue      # only days the primary key does not cover
                        h = t2.get((k2, p))
                        if not h: continue
                        e = (E.get(d) or {}).get('parts', {}).get(p); er = bool(e and S.same(t, e['id'])); rr = S.same(t, h)
                        tot[p]['n'] += 1; tot[p]['rule'] += rr; tot[p]['engine'] += er; tot[p]['gain'] += rr and not er; tot[p]['loss'] += er and not rr
            print(kind, 'minsup', minsup, {p: dict(v) for p, v in tot.items()})

def stacked(minsups, order=('ex', 'wk', 'md')):
    parts = ['orhnutyun', 'harts', 'jashoo', 'hampartsi', 'mankunk']
    tot = collections.defaultdict(collections.Counter)
    for y in S.YEARS:
        tr = [z for z in S.YEARS if z != y]
        prim = S.learn(tr, 3, parts, ambiguous=True)
        tabs = {k: learn2(tr, minsups[k], k, parts) for k in order}
        for d, v in O.items():
            if v['year'] != y: continue
            k1 = S.key_of(d)
            for p in parts:
                t = v['parts'].get(p)
                if not t: continue
                h = prim.get((k1, p)); tier = 'primary'
                h = h[0] if h else None
                if not h:
                    for kind in order:
                        k2 = key2(d, kind)
                        if k2 and (k2, p) in tabs[kind]: h = tabs[kind][(k2, p)]; tier = kind; break
                if not h: continue
                e = (E.get(d) or {}).get('parts', {}).get(p); er = bool(e and S.same(t, e['id'])); rr = S.same(t, h)
                for lab in (p, (p, tier)):
                    tot[lab]['n'] += 1; tot[lab]['rule'] += rr; tot[lab]['engine'] += er; tot[lab]['gain'] += rr and not er; tot[lab]['loss'] += er and not rr
    return tot
if __name__ == '__main__' and '--stack' in sys.argv:
    for ms in ({'ex': 3, 'wk': 3, 'md': 4}, {'ex': 4, 'wk': 4, 'md': 4}):
        t = stacked(ms); print('stacked tiers', ms)
        for k in sorted(t, key=str):
            v = t[k]; print('  ', str(k).ljust(30), dict(v), 'net', v['gain'] - v['loss'])

def emit(years, path, tiers=True, wn=False):
    """situation_sets.json built from `years` only (the shipped table when years = all): primary + optional tiers."""
    parts = ['orhnutyun', 'harts', 'jashoo', 'hampartsi', 'mankunk']
    tab = {}
    tab.update(S.learn(years, 3, ['orhnutyun'], ambiguous=False)); tab.update(S.learn(years, 4, ['harts', 'jashoo', 'hampartsi'], ambiguous=True)); tab.update(S.learn(years, 3, ['mankunk'], ambiguous=True))
    rules = collections.defaultdict(dict)
    for (k, p), (h, n, of) in tab.items(): rules[p][k] = {'hymnId': h, 'support': n, 'of': of}
    if tiers:
        for kind, ms in (('ex', 3), ('wk', 3)):
            for (k, p), h in learn2(years, ms, kind, parts).items(): rules[p][k] = {'hymnId': h, 'support': ms, 'of': ms}
    json.dump({'schema': 'situation-sets/1', 'rules': rules}, open(path, 'w'), ensure_ascii=False)
if __name__ == '__main__' and '--loyo' in sys.argv:
    for y in S.YEARS:
        tr = [z for z in S.YEARS if z != y]
        emit(tr, f'/tmp/sit_t_{y}.json', True); emit(tr, f'/tmp/sit_n_{y}.json', False)
    print('emitted')

if __name__ == '__main__' and '--addtiers' in sys.argv:
    parts = ['orhnutyun', 'harts', 'jashoo', 'hampartsi', 'mankunk']; p_ = os.path.join(S.ROOT, 'data/calendar/situation_sets.json'); d_ = json.load(open(p_))
    for pt in parts:
        for k in [k for k in d_['rules'].get(pt, {}) if k.startswith(('ex:', 'wk:', 'fn:'))]: del d_['rules'][pt][k]
    n = collections.Counter()
    for kind in ('ex', 'wk', 'fn'):
        for (k, p), h in learn2(S.TRAIN, 3, kind, ['jashoo', 'hampartsi'] if kind == 'fn' else parts).items():
            sup = sum(1 for d, v in O.items() if key2(d, kind) == k and v['parts'].get(p) and S.same(v['parts'][p], h)); of = sum(1 for d, v in O.items() if key2(d, kind) == k and v['parts'].get(p))
            d_['rules'][p][k] = {'hymnId': h, 'support': sup, 'of': of}; n[kind] += 1
    # round 14d: Harts only: where no consensus exists, the hymn that more than half of >= 3 prints name ('mj:' + the key); leave-one-year-out +28 tags (+1.35 points of Harts)
    nmj = 0
    for kind, kf in (('primary', S.key_of), ('ex', lambda d: key2(d, 'ex')), ('wk', lambda d: key2(d, 'wk'))):
        grp = collections.defaultdict(list)
        for d, v in O.items():
            if v['year'] not in S.TRAIN: continue
            k = kf(d); t = v['parts'].get('harts')
            if k and t and t['ids']: grp[k].append(t)
        for k, lst in grp.items():
            if len(lst) < 3 or ('mj:' + k) in d_['rules']['harts'] or k in d_['rules']['harts']: continue
            c = collections.Counter(t['ids'][0] for t in lst if len(t['ids']) == 1)
            if not c: continue
            h, nn = c.most_common(1)[0]
            if nn >= 3 and nn / len(lst) > 0.5: d_['rules']['harts']['mj:' + k] = {'hymnId': h, 'support': nn, 'of': len(lst)}; nmj += 1
    print(nmj, 'majority rules (Harts) added')
    d_['key'] += '; mj:<key> = majority hymn (Harts only, round 14d); ex:<Easter offset> outside -70..56 and wk:<weekday>|<label> as secondary keys for days the primary key does not cover (round 14b; leave-one-year-out on the whole engine: +2.2 Orhnutyun, +2.6 Harts, +7.6 Mankunk, +4.3 Jashoo, +2.2 Hampartsi points)'
    json.dump(d_, open(p_, 'w'), ensure_ascii=False, indent=1); print(dict(n), 'tier rules added')


def emit_full(years, path):
    """the shipped table (primary + ex/wk/fn + Harts majority) built from `years` only, for the final leave-one-year-out run"""
    parts = ['orhnutyun', 'harts', 'jashoo', 'hampartsi', 'mankunk']
    tab = {}
    tab.update(S.learn(years, 3, ['orhnutyun'], ambiguous=False)); tab.update(S.learn(years, 4, ['harts', 'jashoo', 'hampartsi'], ambiguous=True)); tab.update(S.learn(years, 3, ['mankunk'], ambiguous=True))
    rules = collections.defaultdict(dict)
    for (k, p), (h, n, of) in tab.items(): rules[p][k] = {'hymnId': h, 'support': n, 'of': of}
    for kind in ('ex', 'wk', 'fn'):
        for (k, p), h in learn2(years, 3, kind, ['jashoo', 'hampartsi'] if kind == 'fn' else parts).items(): rules[p][k] = {'hymnId': h, 'support': 3, 'of': 3}
    for kind, kf in (('primary', S.key_of), ('ex', lambda d: key2(d, 'ex')), ('wk', lambda d: key2(d, 'wk'))):
        grp = collections.defaultdict(list)
        for d, v in O.items():
            if v['year'] not in years: continue
            k = kf(d); t = v['parts'].get('harts')
            if k and t and t['ids']: grp[k].append(t)
        for k, lst in grp.items():
            if len(lst) < 3 or ('mj:' + k) in rules['harts'] or k in rules['harts']: continue
            c = collections.Counter(t['ids'][0] for t in lst if len(t['ids']) == 1)
            if not c: continue
            h, nn = c.most_common(1)[0]
            if nn >= 3 and nn / len(lst) > 0.5: rules['harts']['mj:' + k] = {'hymnId': h, 'support': nn, 'of': len(lst)}
    json.dump({'schema': 'situation-sets/1', 'rules': rules}, open(path, 'w'), ensure_ascii=False)
if __name__ == '__main__' and '--loyo-final' in sys.argv:
    for y in S.YEARS: emit_full([z for z in S.YEARS if z != y], f'/tmp/sit_f_{y}.json')
    print('emitted final')
