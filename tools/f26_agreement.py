#!/usr/bin/env python3
"""Round 17 (measurement only): do the engine, the directories and sacredtradition.am follow each Hador rule?
  node tools/f26_dump.mjs ENGINE.json ; python3 tools/f26_agreement.py ENGINE.json OUT_PREFIX
Applies-n counts days where the rule applies in that source; agree = those where the source's print satisfies the rule's statement (None = cannot be judged, not counted)."""
import json, sys, os, re, collections, datetime
sys.path.insert(0, os.path.dirname(__file__))
from f12_inherit import *
E = json.load(open(sys.argv[1])); OUT = sys.argv[2]
RAW = json.load(open(D6 + 'directories_v4/oracle.json'))['days']; DIR = oracle_days()
V2 = json.load(open(D6 + 'site_build/F13_site_days_v2.json')); H2 = json.load(open(D6 + 'directories_v4/hador2_hymn_rows.json'))['rows']
PTR = json.load(open(ROOT + '/data/calendar/harts_pointers.json')); SER = json.load(open(ROOT + '/data/calendar/sunday_series.json'))
LAST = {}   # hymn id -> id of the last hymn of its run of the same part in its canon
def run_last(hid):
    if hid not in POS: return None
    cid, i = POS[hid]; lst = canons[cid]['hymns']; part = lst[i]['part']; j = i
    while j + 1 < len(lst) and lst[j + 1]['part'] == part: j += 1
    return lst[j]['id']
def same(a, b):
    """a, b = print dicts {ids, pages, inc}"""
    if a['ids'] & b['ids']: return True
    if a['pages'] & b['pages']: return True
    ka, kb = armkey(a.get('inc') or ''), armkey(b.get('inc') or '')
    return len(ka) >= 5 and len(kb) >= 5 and ka[:7] == kb[:7]
def mk(ids=(), pages=(), inc='', mode=None, kind=None, series=None): return {'ids': set(ids), 'pages': {p for p in pages if p}, 'inc': inc, 'mode': mode, 'kind': kind, 'series': series}
def p_engine(d, part):
    e = (E.get(d) or {}).get('parts', {}).get(part)
    return mk([e['id']], [e['page']], e['inc'], e['mode']) if e else None
def p_dir(d, part):
    t = DIR.get(d, {}).get('parts', {}).get(part)
    if not t: return None
    r = (RAW[d].get('parts') or {}).get(part, {})
    return mk(t['ids'], t['pages'], t['inc'], t['mode'], r.get('kind'), r.get('series_no'))
SITE = {}
for d, v in V2['v1_days'].items():
    P = {}
    for x in v['parts']:
        if x['part'] in P: continue
        P[x['part']] = mk([r['id'] for r in (x.get('resolved') or [])], [r['page'] for r in (x.get('resolved') or [])], x.get('opening', ''), x.get('mode'), x.get('kind'), x.get('series'))
    SITE[d] = P
def p_site(d, part): return SITE.get(d, {}).get(part)
SRC = {'engine': p_engine, 'directories': p_dir, 'site': p_site}
def info(d): return E.get(d) or {}
def ordinary_fast(d, wd):
    i = info(d); eo = i.get('eo')
    return i.get('wd') == wd and i.get('fast') == 'fast' and i.get('ck') in ('fast_weekday', 'ferial') and eo is not None and (eo >= 56 or eo <= -70)
def okey(inc): return armkey(inc or '')
PEN_IDS = {x['hymnId'] for x in (PTR['penitential'].get('st_places38') or []) if x.get('hymnId')}
LENT = {int(k): v for k, v in PTR['lent'].items()}
CYC = [e['hymnId'] for e in PTR['martyrs']['cycle']]; OWN = {e['hymnId'] for e in PTR['martyrs']['own'] if e.get('hymnId')}
SER_INC = {armkey(x['incipit'])[:8] for m in SER['hampartsi'].values() for x in m.values()}
RULES = []
def rule(id, hador, rec, text, applies, check, sources=('engine', 'directories', 'site')): RULES.append(dict(id=id, hador=hador, rec=rec, text=text, applies=applies, check=check, sources=sources))
# ---- Hador 1
rule('H1-50a', 'Hador 1', '50', 'Lenten Sundays: the Jashoo sharagan is the FIRST hymn of that Sunday\'s Orhnutyun',
     lambda d: info(d).get('wd') == 'Sun' and info(d).get('eo') is not None and -42 <= info(d)['eo'] <= -7 and info(d).get('ck') == 'sunday',
     lambda d, s: (lambda j, o: None if not j or not o else same(j, mk(o['ids'], [], o['inc'])) or any(same(j, mk([i], [], '')) for i in o['ids']))(SRC[s](d, 'jashoo'), SRC[s](d, 'orhnutyun')), ('engine', 'directories'))
def lastcheck(d, s):
    h = SRC[s](d, 'hampartsi'); ref = (E.get(d) or {}).get('parts', {}).get('orhnutyun')
    if not h or not ref or not ref['ids']: return None
    return same(h, mk([ref['ids'][-1]], [], ref['incs'][-1] if ref.get('incs') else ''))
rule('H1-50b', 'Hador 1', '50', 'Lenten Sundays: the evening Hampartsi is the LAST hymn of that Sunday\'s Orhnutyun',
     lambda d: info(d).get('wd') == 'Sun' and info(d).get('eo') is not None and -42 <= info(d)['eo'] <= -7 and info(d).get('ck') == 'sunday', lastcheck)
rule('H1-51', 'Hador 1', '51', 'First Monday of Lent: penitence Harts «Որ հայիս քաղցրութեամբ» (ԱՁ), the start of the list',
     lambda d: info(d).get('eo') == -48,
     lambda d, s: (lambda h: None if not h else okey(h['inc']).startswith(okey('Որ հայիս')))(SRC[s](d, 'harts')))
rule('R-LENT-HARTS-LIST', 'Hador 1', '52-69', 'Great Lent weekdays: Harts = the successive items of the Penitence-Harts list (one per day, table by Easter offset)',
     lambda d: info(d).get('eo') is not None and -48 <= info(d)['eo'] <= -9 and info(d).get('wd') not in ('Sat', 'Sun') and str(info(d)['eo']) in PTR['lent'] and LENT[info(d)['eo']].get('hymnId') and info(d).get('ck') in ('fast_weekday', 'ferial', 'numbered_day'),
     lambda d, s: (lambda h: None if not h else same(h, mk([LENT[info(d)['eo']]['hymnId']], [], '')))(SRC[s](d, 'harts')))
rule('H1-171a', 'Hador 1', '171', 'Ordinary fast Wednesdays: say the penitence Harts (not «Աստուած հզօր» ԲԿ nor «Անուն քո» ԴԿ)',
     lambda d: ordinary_fast(d, 'Wed'),
     lambda d, s: (lambda h: None if not h else (not okey(h['inc']).startswith(okey('Աստուած հզօր'))) and (not okey(h['inc']).startswith(okey('Անուն քո'))) and (bool(h['ids'] & PEN_IDS) or h.get('kind') in ('Ապշ', 'ապշ') or bool(h['kind'] and 'պշ' in h['kind'])))(SRC[s](d, 'harts')))
rule('H1-171b', 'Hador 1', '171', 'Ordinary fast Wednesdays: Jashoo «Փառաբանութիւն» ԴԿ (p.500)',
     lambda d: ordinary_fast(d, 'Wed'),
     lambda d, s: (lambda j: None if not j else (500 in j['pages'] or okey(j['inc']).startswith(okey('Փառաբանութիւն'))))(SRC[s](d, 'jashoo')))
rule('H1-173', 'Hador 1', '173', 'Ordinary fast Fridays: Jashoo «Որ անսկիզբն» ԴԿ (p.178)',
     lambda d: ordinary_fast(d, 'Fri'),
     lambda d, s: (lambda j: None if not j else (178 in j['pages'] or okey(j['inc']).startswith(okey('Որ անսկիզբն'))))(SRC[s](d, 'jashoo')))
def cyc_idx(h):
    for i in h['ids']:
        if i in CYC: return CYC.index(i)
    return None
rule('H1-178', 'Hador 1', '178-179', 'Martyrs\' Harts: a running pointer through the 12-hymn cycle, +1 per martyrs\' day (the three own-day Harts do not step); tested on consecutive printed days that are in the cycle',
     lambda d: True, None)   # sequence rule, measured separately
rule('H1-179', 'Hador 1', '179', 'Commemoration of Sts Sahak, Hovsep, Sargis, Bagos (first day of the cycle): Harts ԱՁ «Զքեզ արդար»',
     lambda d: 'սահակայ' in armkey(info(d).get('name', '')) and 'յովսեփայ' in armkey(info(d).get('name', '')),
     lambda d, s: (lambda h: None if not h else okey(h['inc']).startswith(okey('Զքեզ արդար')) or okey(h['inc']).startswith(okey('Ըզքեզ արդար')))(SRC[s](d, 'harts')))
rule('H1-168', 'Hador 1', '168', 'Resurrection Hampartsi on the Sundays from Easter to the 3rd Sunday of Vardavar: said «from the mode» (the Sunday\'s mode)',
     lambda d: info(d).get('wd') == 'Sun' and info(d).get('eo') is not None and 7 <= info(d)['eo'] <= 105 and info(d).get('ck') == 'sunday',
     lambda d, s: (lambda h: None if not h or not h['mode'] else h['mode'] == info(d)['mode'])(SRC[s](d, 'hampartsi')))
rule('H1-111', 'Hador 1', '111, 115, 117', 'Eastertide: Jashoo «Քրիստոս յարեաւ» on every Sunday and Saturday until the Ascension',
     lambda d: info(d).get('wd') in ('Sun', 'Sat') and info(d).get('eo') is not None and 0 <= info(d)['eo'] <= 39 and info(d).get('ck') in ('sunday', 'feast_weekday', 'ferial', 'dominical_feast', 'saints_group'),
     lambda d, s: (lambda j: None if not j else ('յարեաւ' in armkey(j['inc']) and 'քրիստոս' in armkey(j['inc'])))(SRC[s](d, 'jashoo')), ('engine', 'directories'))
rule('H1-182', 'Hador 1', '182', '3rd Sunday after Pentecost: evening Hampartsi ԴՁ «Փառաբանակից»',
     lambda d: info(d).get('wd') == 'Sun' and info(d).get('eo') == 70,
     lambda d, s: (lambda h: None if not h else okey(h['inc']).startswith(okey('Փառաբանակից')))(SRC[s](d, 'hampartsi')))
rule('H1-392E', 'Hador 2 / rec. 392 Ե', '392', 'From the Sunday after the Nativity to the middle Sunday of Barekendan the Sunday evening Hampartsi is a Resurrection one (any mode)',
     lambda d: info(d).get('wd') == 'Sun' and info(d).get('eo') is not None and -84 <= info(d)['eo'] <= -56 and info(d).get('ck') == 'sunday',
     lambda d, s: (lambda h: None if not h else armkey(h['inc'])[:8] in SER_INC or armkey(h['inc'])[:6] in {x[:6] for x in SER_INC})(SRC[s](d, 'hampartsi')))
rule('H1-33', 'Hador 1', '33, 56, 191', 'In fasts a saint\'s Orhnutyun is the penitence one «ապաշխարութեան ՚ի ձայնէն»',
     lambda d: info(d).get('ck') in ('saints_group', 'saint') and info(d).get('fast') == 'fast' and info(d).get('wd') not in ('Sun',) and info(d).get('eo') is not None and not (-48 <= info(d)['eo'] <= 56),
     lambda d, s: (lambda o: None if not o else (('պշ' in (o['kind'] or '')) if s != 'engine' else E[d]['parts']['orhnutyun']['src'] in ('orhnutyun_series_penitential', 'generic_eight_modes', 'canon_via_rubric', 'rubric')))(SRC[s](d, 'orhnutyun')))
rule('H1-49', 'Hador 1', '49, 253, 364', 'Hierarchs\' feasts: Jashoo «Զհայրապետականն» (the hierarchs\' common hymn = «Զառաջնորդս» p.440)',
     lambda d: 'հայրապետ' in armkey(info(d).get('name', '')) and info(d).get('wd') != 'Sun',
     lambda d, s: (lambda j: None if not j else (440 in j['pages'] or okey(j['inc']).startswith(okey('Զառաջնորդս')) or okey(j['inc']).startswith(okey('Զհայրապետ'))))(SRC[s](d, 'jashoo')), ('engine', 'directories'))
rule('H1-344', 'Hador 1', '37, 169, 344', 'Martyrs\' feasts: Mankunk «Յիշատակ Քրիստոսի» (ԴԿ)',
     lambda d: 'վկայ' in armkey(info(d).get('name', '')) and info(d).get('wd') != 'Sun' and info(d).get('ck') == 'saints_group',
     lambda d, s: (lambda m: None if not m else m['mode'] == 'ԴԿ' or 'յիշատակ' in armkey(m['inc']))(SRC[s](d, 'mankunk')))
# ---- Hador 2 (Taregir table rows: named hymns)
PARTMAP = [('Համբարձի', 'hampartsi'), ('Հարց', 'harts'), ('Մանկունք', 'mankunk'), ('Ճաշու', 'jashoo')]
wk = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
def easter(y):
    a = y % 19; b = y // 100; c = y % 100; d = b // 4; e = b % 4; f = (b + 8) // 25; g = (b - f + 1) // 3; h = (19 * a + b - d - g + 15) % 30; i = c // 4; k = c % 4; l = (32 + 2 * e + 2 * i - h - k) % 7; m = (a + 11 * h + 22 * l) // 451
    return [(h + l - 7 * m + 114) // 31, (h + l - 7 * m + 114) % 31 + 1]
ROWS = collections.defaultdict(list)   # date -> rows
YEARS_T = sorted({int(d[:4]) for d in E})
for y in range(2013, 2031):
    if y % 4 == 0: continue   # leap years use the leap tables (not keyed here)
    em, j6 = easter(y), wk[datetime.date(y, 1, 6).weekday()]
    for r in H2:
        if r['easter_md'] == em and r['jan6_weekday'] == j6:
            for kw, part in PARTMAP:
                if r['canon_type'].startswith(kw) and 'պաշխար' not in r['canon_type']: ROWS[f"{y}-{r['month']:02d}-{r['day']:02d}"].append((part, r)); break
def h2_check(d, s):
    out = []
    for part, r in ROWS.get(d, []):
        t = SRC[s](d, part)
        if not t: continue
        inc = okey(r['incipit']); ok = len(inc) >= 4 and (okey(t['inc']).startswith(inc[:7]) or inc[:7] in okey(t['inc'])[:12]) and (not r.get('mode') or not t['mode'] or t['mode'] == r['mode'] or okey(t['inc']).startswith(inc[:7]))
        out.append(ok)
    return out
# ---- measurement
def days_for(src):
    if src == 'engine': return sorted(E)
    if src == 'directories': return sorted(DIR)
    return sorted(SITE)
res = {}
for R in RULES:
    row = {'id': R['id'], 'hador': R['hador'], 'record': R['rec'], 'text': R['text']}
    for s in ('engine', 'directories', 'site'):
        if s not in R['sources']: row[s] = {'n': 0, 'agree': 0, 'note': 'source does not print this part'}; continue
        n = a = 0; bad = []
        if R['check'] is None: row[s] = None; continue
        for d in days_for(s):
            if s == 'engine' and not ('2026' <= d[:4] <= '2030'): continue    # engine: the 2026-2030 sweep (the directory dates are covered by the directories column's days below)
            if not R['applies'](d): continue
            try: ok = R['check'](d, s)
            except Exception as ex: ok = None
            if ok is None: continue
            n += 1; a += bool(ok)
            if not ok and len(bad) < 6: bad.append(d)
        row[s] = {'n': n, 'agree': a, 'departures': bad}
    # engine on the directory dates too
    n = a = 0
    for d in sorted(DIR):
        if R['check'] is None or not R['applies'](d): continue
        try:
            if R['check'](d, 'directories') is None: continue
            ok = R['check'](d, 'engine')
        except Exception: ok = None
        if ok is None: continue
        n += 1; a += bool(ok)
    row['engine_on_directory_dates'] = {'n': n, 'agree': a}
    res[R['id']] = row
# Hador 2 rows
row = {'id': 'H2-ROWS', 'hador': 'Hador 2', 'record': 'Taregir tables TT-01..36', 'text': 'The Taregir row names the day\'s hymn (Harts, Hampartsi, Mankunk, Jashoo): the day takes it. Non-leap years only (leap-year tables not keyed here)'}
for s in ('engine', 'directories', 'site'):
    n = a = 0; bad = []
    for d in days_for(s):
        if s == 'engine' and not ('2026' <= d[:4] <= '2030'): continue
        for ok in h2_check(d, s):
            n += 1; a += ok
            if not ok and len(bad) < 6: bad.append(d)
    row[s] = {'n': n, 'agree': a, 'departures': bad}
n = a = 0
for d in sorted(DIR):
    for ok in h2_check(d, 'engine'): n += 1; a += ok
row['engine_on_directory_dates'] = {'n': n, 'agree': a}; res['H2-ROWS'] = row
# pointer rules measured as sequences
def seq_cycle(src):
    n = a = 0; bad = []
    for y in range(2013, 2031):
        days = sorted(d for d in (E if src == 'engine' else (DIR if src == 'directories' else SITE)) if d.startswith(str(y)))
        if src == 'engine' and not ('2026' <= str(y) <= '2030'): continue
        prev = None
        for d in days:
            h = SRC[src](d, 'harts')
            if not h or not info(d).get('ck') in ('saints_group', 'saint'): continue
            ci = cyc_idx(h)
            if ci is None: continue
            if prev is not None:
                n += 1; a += (ci - prev[1]) % 12 == 1
                if (ci - prev[1]) % 12 != 1 and len(bad) < 6: bad.append(d)
            prev = (d, ci)
    return {'n': n, 'agree': a, 'departures': bad}
row = res['H1-178']; row['engine'] = seq_cycle('engine'); row['directories'] = seq_cycle('directories'); row['site'] = seq_cycle('site')
n = a = 0
for y in (2013, 2015, 2016, 2017, 2019, 2020, 2022, 2026):
    prev = None
    for d in sorted(x for x in DIR if x.startswith(str(y))):
        h = p_engine(d, 'harts')
        if not h or not info(d).get('ck') in ('saints_group', 'saint'): continue
        ci = cyc_idx(h)
        if ci is None: continue
        if prev is not None: n += 1; a += (ci - prev) % 12 == 1
        prev = ci
row['engine_on_directory_dates'] = {'n': n, 'agree': a}
# penitence order (+1 on consecutive eligible days)
PL = PTR['penitential'].get('st_places38'); IDX = {x['hymnId']: i for i, x in enumerate(PL) if x.get('hymnId')}; N = len(PL)
BYMS = {(x['mode'], x['series']): i for i, x in enumerate(PL)}
def pen_seq(src, yrs):
    n = a = 0; bad = []
    for y in yrs:
        days = [d for d in sorted(E) if d.startswith(str(y)) and ordinary_fast(d, 'Wed')]
        prev = None
        for d in days:
            h = SRC[src](d, 'harts')
            if not h: prev = None; continue
            pi = None
            for i in h['ids']:
                if i in IDX: pi = IDX[i]
            if pi is None and h.get('series') and (h.get('mode'), h['series']) in BYMS: pi = BYMS[(h['mode'], h['series'])]
            if pi is None: prev = None; continue
            if prev is not None and (datetime.date.fromisoformat(d) - datetime.date.fromisoformat(prev[0])).days == 7:
                n += 1; a += (pi - prev[1]) % N == 1
                if (pi - prev[1]) % N != 1 and len(bad) < 6: bad.append(d)
            prev = (d, pi)
    return {'n': n, 'agree': a, 'departures': bad}
rule('H1-171c', 'Hador 1', '171', 'Penitence Harts in ORDER on the Wednesdays (each next ordinary fast Wednesday takes the next place of the list)', lambda d: True, None)
res['H1-171c'] = {'id': 'H1-171c', 'hador': 'Hador 1', 'record': '171', 'text': RULES[-1]['text'], 'engine': pen_seq('engine', range(2026, 2031)), 'directories': pen_seq('directories', (2013, 2015, 2016, 2017, 2019, 2020, 2022, 2026)), 'site': pen_seq('site', (2026,)), 'engine_on_directory_dates': pen_seq('engine', (2013, 2015, 2016, 2017, 2019, 2020, 2022))}
json.dump({'rules': res, 'generated': datetime.datetime.now().isoformat(timespec='seconds')}, open(OUT + '.json', 'w'), ensure_ascii=False, indent=1)
for k, v in res.items():
    f = lambda x: '-' if not x else f"{x['agree']}/{x['n']}"
    print(f"{k:18} engine2026-30 {f(v.get('engine')):>10}  engine@dirdates {f(v.get('engine_on_directory_dates')):>9}  directories {f(v.get('directories')):>10}  site {f(v.get('site')):>8}")
# ---- round 20: swing of each Hador statement on the directory dates (directory follows the statement x engine follows it)
swing = {}
for R in RULES:
    if not R['check']: continue
    t = collections.Counter()
    for d in sorted(DIR):
        if DIR[d]['year'] == 2019 or d not in E: continue
        try:
            if not R['applies'](d): continue
            cd = R['check'](d, 'directories'); ce = R['check'](d, 'engine')
        except Exception: continue
        if cd is None or ce is None: continue
        t[('dir_follows' if cd else 'dir_departs', 'engine_follows' if ce else 'engine_departs')] += 1
    if t: swing[R['id']] = {f'{a}|{b}': n for (a, b), n in t.items()}
json.dump(swing, open(OUT + '_swing.json', 'w'), ensure_ascii=False, indent=1)
print('swing (directory x engine; 2019 excluded):')
for k, v in swing.items(): print(' ', k, v, '=> switching the engine to the statement: +%d / -%d' % (v.get('dir_follows|engine_departs', 0), v.get('dir_departs|engine_follows', 0)))
