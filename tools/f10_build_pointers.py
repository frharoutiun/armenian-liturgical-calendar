#!/usr/bin/env python3
"""F10 round 2: build data/calendar/harts_pointers.json (the RUNNING POINTER of the penitence Harts and the Great Lent table).
   python3 tools/f10_build_pointers.py [--train 2013,2015,...] [--out path]
Principle (Hador 1 ord.171 p.55, ord.178, p.11; HADOR_RULINGS.md R-LENT-HARTS-LIST, R-PENIT-WEDSAT-SEQ, R-AGHTSMI-POINTER):
  * Great Lent Mon-Fri: the hymn is a function of the Easter offset (one place of the Penitence-Harts list per day).
  * from the first fast weekday after the week of Pentecost, every ordinary fast weekday that is not a Friday takes the NEXT place of the same list (one
    running pointer, 'where you left off'), skipping the two hymns Hador 1 excludes. Free parameters: the start place (1) and the excluded places (2).
Inputs: output/audit/f10_features.json (tools/f10_features.mjs), output/directories_v4/oracle.json, tools/f10_ptr_days.json (tools/f10_ptr_days.mjs).
"""
import json, os, re, sys, argparse, collections
D = os.environ.get('F10_DONATSOOYTS', '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization')
ap = argparse.ArgumentParser(); ap.add_argument('--train', default=''); ap.add_argument('--out', default='data/calendar/harts_pointers.json'); ap.add_argument('--days', default='/tmp/f10/ptr_days.json')
a = ap.parse_args()
DAYS = json.load(open(a.days))
F = json.load(open(D + '/output/audit/f10_features.json'))
train = set(a.train.split(',')) if a.train else set(DAYS)
MODES = ['ԱՁ', 'ԱԿ', 'ԲՁ', 'ԲԿ', 'ԳՁ', 'ԳԿ', 'ԴՁ', 'ԴԿ']; SER = 'ԱԲԳԴԵԶ'
def pos(d): return d['pos']
def place(p): return {'mode': MODES[p // 6], 'series': SER[p % 6]}
# place -> hymn id: the hymn the directories print for (Ապշ., mode, series), majority over the training years, >= 2 votes
vote = collections.defaultdict(collections.Counter)
HI = json.load(open('data/calendar/hymn_index.json'))
def ak(x): return re.sub(r'[^ա-և]', '', (x or '').lower().replace('ու', 'ւ').replace('ը', ''))
PSEC = {s_['id'] for s_ in HI['sections'] if ('հարց' in ak(s_['title']) and 'ապաշխար' in ak(s_['title'])) or ('աղւհաց' in ak(s_['title']) and 96 <= ((s_.get('pages') or [0])[0]) <= 160)}   # the Harts of penitence are also printed inside the canons of the Sundays of Aghtsmi (e.g. p115, third Sunday)
INPEN = {h['id'] for h in HI['hymns'] if (h.get('canon') or h['section']) in PSEC or h['section'] in PSEC}
for iso, f in F.items():   # which place holds which hymn is a fact of the book: all directories vote (only hymns of the Penitence-Harts sections count), the PHASE below is fitted on the training years
    for t in f['tags']:
        if t['part'] == 'harts' and (t.get('kind') or 'Ապշ').startswith('Ապշ') and t.get('series') and t.get('mode') in MODES:
            cands = [t['hymnId']] if (t.get('hymnId') and t.get('status') in ('resolved', 'page_only')) else (t.get('cands') or [])
            cands = [c for c in cands if c in INPEN]
            if len(cands) == 1: vote[MODES.index(t['mode']) * 6 + SER.index(t['series'])][cands[0]] += 1
def hid(p):
    c = vote.get(p)
    if not c: return None
    h, n = c.most_common(1)[0]; return h if n >= 2 and n / sum(c.values()) >= 0.6 else None
# eligible days for the running pointer (cheap day facts only: the engine can compute them without resolving hymns)
def P(d): return d['fast'] == 'fast' and d['wd'] != 'Fri' and d['ck'] in ('fast_weekday', 'ferial') and d['eo'] is not None and d['eo'] >= 56
seen = collections.Counter()
for y in DAYS:   # the list of places is the book's (all directories); the phase is fitted on the training years
    for d in DAYS[y]:
        if P(d) and pos(d) is not None and (d.get('okind') or 'Ապշ').startswith('Ապշ'): seen[pos(d)] += 1
L0 = sorted(p for p, n in seen.items() if n >= 1)
def fit(excl):
    L = [p for p in L0 if p not in excl]; idx = {p: i for i, p in enumerate(L)}; N = len(L); offs = collections.Counter(); pts = 0
    for y in train:
        k = 0
        for d in DAYS[y]:
            if not P(d): continue
            if pos(d) in idx and (d.get('okind') or 'Ապշ').startswith('Ապշ'): offs[(idx[pos(d)] - k) % N] += 1; pts += 1
            k += 1
    o, n = offs.most_common(1)[0]; return n / pts, N, o, pts, L
import itertools
best = max(((fit({a_, b_})[0], a_, b_) for a_, b_ in itertools.combinations(L0, 2)))
agree, N, start, pts, L = fit({best[1], best[2]})
MAN = json.load(open('data/calendar/harts_place_ids.json'))['places'] if os.path.exists('data/calendar/harts_place_ids.json') else {}   # ids read from the scans
for _p in L:
    _k = MODES[_p // 6] + '|' + SER[_p % 6]
    if _k in MAN and not hid(_p): vote[_p][MAN[_k]['hymnId']] += 99
penitential = {'eoMin': 56, 'rule': 'every ordinary fast weekday that is not a Friday (class fast_weekday or ferial, fasting status fast) from Easter offset 56 takes the next place of the penitence-Harts list',
               'places': [dict(place(p), hymnId=hid(p), p=p) for p in L], 'excluded': [place(best[1]), place(best[2])], 'start': start, 'N': N, 'fit': {'points': pts, 'same_phase': round(agree, 3), 'years': sorted(train)}}
# Great Lent table: Mon-Fri, Easter offset -48..-9, place by majority over the training years
lent = {}
byeo = collections.defaultdict(collections.Counter)
for y in train:
    for d in DAYS[y]:
        if d['eo'] is not None and -48 <= d['eo'] <= -9 and pos(d) is not None and (d.get('okind') or 'Ապշ').startswith('Ապշ'): byeo[d['eo']][pos(d)] += 1
for eo, c in sorted(byeo.items()):
    p, n = c.most_common(1)[0]
    if n >= 2 and n / sum(c.values()) >= 0.6: lent[str(eo)] = dict(place(p), hymnId=hid(p), n=n, of=sum(c.values()))
static = json.load(open('data/calendar/harts_pointers.json')) if os.path.exists('data/calendar/harts_pointers.json') else {}   # Hador data that is not fitted: Friday cycle list, martyrs' cycle (carried over)
out = {'schema': 'harts-pointers/1', 'sources': 'Hador 1 ord.171 p.55, ord.178, p.11; printed directories ' + ','.join(sorted(train)), 'penitential': penitential, 'lent': lent, **{k: static[k] for k in ('friday', 'martyrs') if k in static}}
open(a.out + '.tmp', 'w').write(json.dumps(out, ensure_ascii=False, indent=0)); os.replace(a.out + '.tmp', a.out)
print('places', N, 'excluded', penitential['excluded'], 'start', start, 'same-phase', round(agree, 3), 'of', pts, '| lent days', len(lent), 'with hymn id', sum(1 for v in lent.values() if v['hymnId']), '| places with hymn id', sum(1 for p in penitential['places'] if p['hymnId']))
