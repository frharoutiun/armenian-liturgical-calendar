#!/usr/bin/env python3
"""F15 (read-only): double-check hymn modes against the owner's other lists, the printed headings, the directories and sacredtradition.am.
Reads data/calendar/hymn_index.json, the Unicode units/stanzas, f2/reference_entries.json (E, J, L), directories_v4/*.json, parsed_round9.json and one engine dump
(tools/f11_dump.mjs). Writes ONLY output/site_build/F15_MODE_CHECK.md and F15_mode_fixes.json in the tool project. Applies nothing.
   python3 tools/f15_mode_check.py [engine_dump.json]     (engine dump: node tools/f11_dump.mjs > file)"""
import json, re, collections, os, sys
P = '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/'
S = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
OUT = P + 'output/site_build/'
MARGIN_MODE = {'աձ': 'ԱՁ', 'ակ': 'ԱԿ', 'բձ': 'ԲՁ', 'բկ': 'ԲԿ', 'գձ': 'ԳՁ', 'գկ': 'ԳԿ', 'դձ': 'ԴՁ', 'դկ': 'ԴԿ'}
# the eight printed series headings (the whole mode, letter AND half): Առաջին ձայն ԱՁ, Երկրորդ ձայն ԲՁ, Երրորդ ձայն ԳՁ, Չորրորդ ձայն ԴՁ, Առաջին կողմ ԱԿ, Աւագ կողմ ԲԿ, Վառ ձայն ԳԿ, Վերջ ձայն ԴԿ
HM = {'առաջին ձայն': 'ԱՁ', 'երկրորդ ձայն': 'ԲՁ', 'երրորդ ձայն': 'ԳՁ', 'չորրորդ ձայն': 'ԴՁ', 'առաջին կողմ': 'ԱԿ', 'առաջի կողմ': 'ԱԿ', 'աւագ կողմ': 'ԲԿ', 'վառ ձայն': 'ԳԿ', 'վերջ ձայն': 'ԴԿ'}
hy = json.load(open(S + 'data/calendar/hymn_index.json'))['hymns']
H = {h['id']: h for h in hy}
seq = json.load(open(P + 'output/site_build/w10/unicode_sequence.json'))['sequence']
units = {u['u']: u for u in json.load(open(P + 'output/sharagnots_unicode_proof/unicode_units.json'))['units']}
st = json.load(open(P + 'output/sharagnots_anchored/stanzas.json'))['stanzas']
margin = {}; rawtag = {}
for x in sorted(st, key=lambda y: (y['hymn_id'], y.get('stanza_n') or 0)):
    hid = x['hymn_id']
    if hid in margin: continue
    for uid in x.get('unit_ids') or []:
        u = units.get(int(str(uid).split('-')[-1]))
        for t in (u or {}).get('tags') or []:
            m = next((MARGIN_MODE[q] for q in t.split('/') if q in MARGIN_MODE), None)
            if m and hid not in margin: margin[hid] = (m, t); rawtag[hid] = (u.get('text') or '')[:40]
kr = {}
hid_of = {x['id']: x['hymn_id'] for x in st}
seenk = collections.defaultdict(collections.Counter)
for sec in json.load(open(S + 'data/corpus.json')):
    for stz in sec.get('stanzas') or []:
        ms = stz.get('modes') or []
        if len(ms) != 1: continue
        for v in stz.get('verses') or []:
            h_ = hid_of.get(v.get('a'))
            if h_: seenk[h_][ms[0]] += 1
kr = {k: next(iter(c)) for k, c in seenk.items() if len(c) == 1}
# directories: printed mode of a part whose opening resolves to exactly one catalog hymn (prefix match; days = how many directory-days)
DIR = collections.defaultdict(collections.Counter)
for y in (2013, 2015, 2016, 2017, 2019, 2020, 2022, 2026):
    for iso, day in json.load(open(P + f'output/directories_v4/{y}.json'))['days'].items():
        for pn, p in (day.get('parts') or {}).items():
            r = p.get('resolution') or {}; c = r.get('candidates') or []
            if p.get('form') == 'incipit' and p.get('mode') and len(c) == 1 and len(r.get('best_ids') or []) == 1 and r.get('hymn_id') == c[0]['hymn_id']:
                DIR[c[0]['hymn_id']][p['mode']] += 1
# heading blocks: the head Harts/Orhnutyun hymn directly under a printed heading
def hmode(t):
    t = t.lower()
    return next((v for k, v in HM.items() if k in t), None)
spans, cur, seen = [], None, set()
TITLE = re.compile(r'^\W*(?:Կ\s*Ա\s*Ն\s*Ո\s*Ն|ԿԱՆՈՆ|Կանոն|ՇԱՐԱԿԱՆ|Շարական)')
for x in seq:
    if x['kind'] == 'heading':
        t = x.get('text') or ''
        if len(t) < 60 and hmode(t): cur = {'text': t.strip(), 'mode': hmode(t), 'page': (x.get('scan_pages') or [None])[0], 'hymns': []}; spans.append(cur)
        elif TITLE.search(t): cur = None
    elif x['kind'] == 'stanza' and cur:
        h_ = x.get('hymn_id')
        if not h_ or h_ in seen: continue
        seen.add(h_); hh = H.get(h_); pg = ((hh or {}).get('pages') or [None])[0]
        if hh and pg is not None and cur['page'] is not None and cur['page'] <= pg <= cur['page'] + 12: cur['hymns'].append(h_)
heading_head = {}
for s in spans:
    for h_ in s['hymns']:
        if (H[h_].get('category') or '')[:3] in ('Հար', 'Օրհ'): heading_head[h_] = (s['mode'], s['text'], s['page']); break

def refs(h): return h.get('mode_refs') or {}
def row(hid):
    h = H[hid]; r = refs(h); m = margin.get(hid); d = DIR.get(hid)
    return {'id': hid, 'incipit': h['incipit'][:44], 'pages': h['pages'], 'category': h.get('category'), 'catalog': h['mode'], 'status': h['mode_status'], 'old_index': h.get('mode_index'),
            'unicode_tag': m and m[1], 'unicode_tag_mode': m and m[0], 'unicode_text': rawtag.get(hid), 'heading': heading_head.get(hid, (None,))[0], 'E': r.get('E'), 'J': r.get('J'), 'L': r.get('L'), 'krapar': kr.get(hid),
            'directory': dict(d) if d else None, 'directory_days': sum(d.values()) if d else 0}

# ---------------- proposed fixes (each backed by a page I viewed or by block structure; evidence stated per fix) ----------------
FIX = []
def fix(ids, new, conf, ev, klass):
    for i in ids: FIX.append({'id': i, 'field': 'mode', 'old': H[i]['mode'], 'proposed': new, 'confidence': conf, 'status': 'proposed', 'class': klass, 'evidence': ev})
fix(['SH9e53940b8d'], 'ԴԿ', 'high', ['scan p464 viewed: the right column is headed «Հարց․ Վերջ ձայն» (printed word; Վերջ = Դ, as p498 and p264 «Վերջ ձայն» = ԴԿ) and the hymn is its first; the margin shows հրց + a Գ/Դ glyph not separable at 1825x2750',
    'Unicode doc text «487. (հ)/(գկ) Առ քեզ ...» types գկ: the only witness for Գ', 'lists: E ԴԿ, J ԴԿ, L ԴԿ; Krapar ԴԿ; old index ԴԿ', 'F10_SCAN_REVIEW_QUEUE.json p464 already said so'], 'heading-vs-tag')
fix(['SH03d9daeb84'], 'ԴԿ', 'high', ['scan p446 viewed: «Օրհնութիւն՝ Վերջ ձայն» heading in the left column, the hymn «Ի յիշատակըս վըկայից քոց» is its head, margin օրհ + Գ/Դ glyph not separable',
    'Unicode text «(ահ)/(գկ) Ի յիշատակըս ...» types գկ', 'Krapar ԴԿ, old index ԴԿ; no list entry (E/J/L silent)', 'same series as p264/p464 where Վերջ ձայն = ԴԿ'], 'heading-vs-tag')
fix(['SH3aafac72a7', 'SH6c1e365bf5'], 'ԲԿ', 'high', ['scan p457 viewed: both hymns («Հրաշափառ ճըգնութեամբ» Jashoo, «Որ պըսակիչդ ես» Hampartsi) stand in the LEFT column ABOVE the heading «Հարց՝ Երրորդ ձայն» (right column) = tail of the ԲԿ block; the heading span rule gave them the next block\'s letter Գ',
    'lists: E ԲԿ, L ԲԿ (both); J ԲԿ and Krapar ԲԿ for «Որ պըսակիչդ»; old index ԲԿ', 'directories print ԲԿ for these openings (22 and 9 directory-days)'], 'heading-span-tail')
fix(['SH2a2498ec30'], 'ԱՁ', 'medium', ['scan p98 viewed: no mode label stands beside this Harts (margin shows only հրց; the lone «գ» further down the left column is Գործք); the Unicode «(գկ)» is not a printed mode label here',
    'L ԱՁ; directories print ԱՁ place Ե for «Բարեբանեալ ես թագաւոր» (6 directory-days; 8 directories); F10: place ԱՁ Ե; the p99 neighbours of this penitence block are E-confirmed ԱՁ'], 'tag-without-printed-label')
fix(['SHabd222d065', 'SH493712f74f', 'SH454e085c2a', 'SH362c347046', 'SH75bd8a44cd', 'SH6597cf0861', 'SH450d601257', 'SHe773cea369', 'SH13131ac301', 'SHc005d28987', 'SHb8c7d3c93c'], 'ԳԿ', 'medium',
    ['p441-443: the Orhnutyun block headed by SH585e81cabb «Այսօր հրեշտակաց դասքն» (Unicode tag ահ/գկ, J ԳԿ) has NO printed-heading line in the Unicode doc (the series order Երրորդ ձայն ԳՁ p439, [Վառ ձայն ԳԿ], Չորրորդ ձայն ԴՁ p444 leaves exactly this gap); the span rule stretched the p439 heading (Գ+Ձ) over it',
     'p443 viewed: these hymns run to the block end (Jashoo «Այսօր եւ մեք տօնեսցուք», Hampartsi «Լրցէք»), after which the next series starts', 'list witnesses where present: E ԳԿ (SH454e085c2a), L ԳԿ (SH6597cf0861, SH13131ac301); J ԴԿ for two (letter dissent); Krapar/old index ԴՁ/ԲՁ (shared confusion)',
     'letter Գ is kept; only the half Ձ -> Կ changes; hymns without list entries rest on the block structure alone'], 'heading-span-gap')
fix(['SHbb6bd435f5', 'SHecc592f48f', 'SH8b11bb8cca', 'SH287e6dda75', 'SH137b061652', 'SH15078a5471', 'SHd3fd208260', 'SH2c850d9869'], 'ԴԿ', 'low',
    ['p446 viewed: «Օրհնութիւն՝ Վերջ ձայն» (ԴԿ) opens at the foot of p446; p447 viewed: the hymns that follow are its Metsatsutse ... Hampartsi, ending where p448 starts «Կանոն Հարցիցն Համօրէն Մարտիրոսաց»; the catalog gives these ԳՁ',
     'list witnesses: J ԴԿ (SHbb6bd435f5, SHecc592f48f), L ԴԿ (SH287e6dda75, SH15078a5471); J ԳԿ for SH287e6dda75 (letter dissent); four have no list entry', 'Krapar/old index ԳՁ (the shared Գ/Դ + Ձ/Կ confusion)', 'block-structure inference: not confirmed by a printed label on these hymns'], 'tail-of-block')
fix(['SHc7029c5324'], 'ԱԿ', 'medium', ['p451-453 block «Հարց Առաջին կողմ» (ԱԿ, head p451 tag ակ); this Jashoo stands before the next heading «Հարց Երկրորդ ձայն» (the heading span rule gave it Բ although the hymn precedes the heading on the page)', 'old index ԱԿ and Krapar ԱԿ; no list entry'], 'heading-span-tail')
fix(['SH089a8662b3', 'SHf5d9dcc0fa', 'SH607a7c3f3d'], 'ԳԿ', 'medium', ['p460 viewed: inside the block «Հարց՝ Վառ ձայն» (ԳԿ; head SH02867ef58a confirmed by E, J, L, Krapar); the other hymns of the block are already ԳԿ (E-confirmed)', 'SHf5d9dcc0fa: J ԳԿ; SH089a8662b3: Gordzk, Krapar ԴԿ (shares the old confusion); SH607a7c3f3d: index only', 'block-structure inference for the two without list entry'], 'block-consistency')
FIXED = {f['id']: f['proposed'] for f in FIX}

# ---------------- examined set ----------------
UNI = ('printed_margin', 'printed_heading', 'course_text', 'ode_set_order', 'printed_margin_scan', 'scan_family_corrected')
X = collections.OrderedDict()
def add(hid, why): X.setdefault(hid, set()).add(why)
for h in hy:
    r = refs(h)
    if h['mode_status'] in UNI and any(v and v != h['mode'] for v in r.values()): add(h['id'], 'unicode_first_vs_list')
for hid, cn in DIR.items():
    if cn.most_common(1)[0][0] != H[hid]['mode'] or (hid in margin and margin[hid][0] != cn.most_common(1)[0][0]): add(hid, 'directory_dissent')
PG = set([99, 131, 132, 142, 143, 144, 145, 155, 156, 157] + list(range(448, 467)))
for h in hy:
    if PG & set(h['pages']) and (h['mode_status'] in ('index_only', 'reference_single', 'conflict_unresolved', 'needs_review') or h.get('mode_review') or h.get('mode_confidence') in ('low', 'medium')): add(h['id'], 'item_d_pages_low_confidence')
for hid in FIXED: add(hid, 'proposed_fix')
for hid in ('SH64e3117925', 'SH6a4ac17055', 'SHe09834d1eb', 'SH4efac8410c', 'SH9e53940b8d'): add(hid, 'item_ab')
engine = json.load(open(sys.argv[1])) if len(sys.argv) > 1 else {}
ST = json.load(open(P + 'output/reference/sacredtradition_cache/parsed_round9.json'))
def ak(x): return re.sub(r'[^ա-և]', '', (x or '').lower().replace('ու', 'ւ').replace('ը', ''))
def lev(a, b):
    d = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        p, d[0] = d[0], i
        for j in range(1, len(b) + 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] != b[j - 1]))
    return d[-1]
def same_open(a, b):
    a, b = ak(a)[:9], ak(b)[:9]; n = min(len(a), len(b)); return len(a) >= 5 and len(b) >= 5 and lev(a[:n], b[:n]) <= 2
def cls(a, b):
    if not a or not b or len(a) != 2 or len(b) != 2: return 'other'
    if a == b: return 'same'
    if a[1] == b[1] and {a[0], b[0]} == {'Գ', 'Դ'}: return 'Գ/Դ'
    if a[0] == b[0] and {a[1], b[1]} == {'Ձ', 'Կ'}: return 'Ձ/Կ'
    if a[1] == b[1] and {a[0], b[0]} == {'Ա', 'Բ'}: return 'Ա/Բ'
    return 'other'
SITE = {}      # hid -> list of (date, part, site mode, series)
site_rows = []
for iso, parts in sorted(ST.items()):
    for part, s in parts.items():
        eng = (engine.get(iso, {}).get('parts') or {}).get(part)
        if part == 'orhnutyun' or not eng or eng['mode'] == s['mode']: continue
        if same_open(s['opening'], eng['inc']):
            ids = [h['id'] for h in hy if eng.get('page') in h['pages'] and same_open(eng['inc'], h['incipit'])]
            if ids:
                SITE.setdefault(ids[0], []).append((iso, part, s['mode'], s['series'])); add(ids[0], 'site_same_opening_mode_mismatch')
        site_rows.append((iso, part, s['mode'], s['series'], s['opening'][:30], eng['mode'], eng['inc'][:30], eng.get('page'), same_open(s['opening'], eng['inc']), cls(eng['mode'], s['mode'])))

def verdict(hid):
    h = H[hid]; r = row(hid); final = FIXED.get(hid, h['mode'])
    if hid in FIXED: return 'catalog_wrong', final, []
    wit = {}
    if r['unicode_tag_mode']: wit['Unicode tag'] = r['unicode_tag_mode']
    if r['heading']: wit['heading'] = r['heading']
    for k in ('E', 'J', 'L'):
        if r[k]: wit['list ' + k] = r[k]
    if r['krapar']: wit['Krapar'] = r['krapar']
    if r['directory'] and r['directory_days'] <= 40: wit['directory'] = max(r['directory'], key=r['directory'].get)
    if hid in SITE: wit['sacredtradition.am'] = SITE[hid][0][2]
    dis = {k: v for k, v in wit.items() if v != final}
    strong = {k: v for k, v in dis.items() if k not in ('list J', 'list L', 'Krapar')}
    if not wit: return 'unwitnessed', final, []
    if not dis: return 'confirmed', final, []
    if not strong and (len(wit) - len(dis) >= 1): return 'confirmed', final, list(dis)
    if set(dis) <= {'list J', 'list L', 'Krapar'} and ('list E' in wit and 'list E' not in dis): return 'confirmed', final, list(dis)
    return 'sources_disagree', final, list(dis)

V = collections.OrderedDict()
for hid in X: V[hid] = verdict(hid)
cnt = collections.Counter(v[0] for v in V.values())
# per-source agreement against the final value, over the examined set
agree = collections.defaultdict(lambda: [0, 0])
for hid in X:
    r = row(hid); final = V[hid][1]
    for k, v in (('Unicode tag', r['unicode_tag_mode']), ('printed heading (head hymns)', r['heading']), ('Echmiadzin TOC (E)', r['E']), ('Jerusalem list (J)', r['J']), ('Sharagan List.pdf OCR (L)', r['L']), ('Krapar', r['krapar']),
                 ('directories (<=40 days)', max(r['directory'], key=r['directory'].get) if r['directory'] and r['directory_days'] <= 40 else None), ('old index', r['old_index'])):
        if v: agree[k][1] += 1; agree[k][0] += (v == final)
# calibration of the tag against the printed heading at head hymns, and of each list at head hymns
cal = collections.defaultdict(lambda: [0, 0])
for hid, (hm, t, pg) in heading_head.items():
    if pg == 376: continue   # a stray fragment («Որ ըզպտուղն: 113 Երկրորդ ձայն») that is not a series heading
    r = row(hid)
    for k, v in (('Unicode tag', r['unicode_tag_mode']), ('E', r['E']), ('J', r['J']), ('L', r['L']), ('Krapar', r['krapar'])):
        if v: cal[k][1] += 1; cal[k][0] += (v == hm)
    if r['old_index'] or True:
        pass
# sets for the conflict table
conf = [hid for hid in X if V[hid][0] == 'sources_disagree']
json.dump({'generated': '2026-11-25', 'note': 'READ-ONLY proposals; nothing applied. status is always proposed. Reverse = keep old.', 'rule_basis': 'owner 2026-10-25: Unicode doc first; where silent the lists decide; F15 adds: a printed heading word (Վառ=ԳԿ, Վերջ=ԴԿ, Աւագ կողմ=ԲԿ ...) outranks a typed Գ/Դ margin glyph when they conflict, and a hymn that precedes a heading on the page belongs to the previous block',
           'fixes': FIX,
           'engine_link_fix': [{'date': '2026-11-29', 'part': 'harts', 'field': 'resolved_hymn', 'old': 'SH64e3117925 (p250, Voghormya, ԳԿ)', 'proposed': 'SH6a4ac17055 (p232, Harts of the Resurrection series, ԱԿ, place Գ)', 'confidence': 'medium', 'status': 'proposed',
                                'evidence': ['directory 2026 11-29: «Հրց. Յար. ակ. Գ. Անսկիզբն Բանդ» (same line 2026 04-15 and others): Harts, Resurrection series, mode ԱԿ, place Գ', 'E: «Անսկիզբն Բանդ մարմնացար» Հարց Յրթ ԱԿ; J: «Անսկիզբն բանդ (գ)» Հ ԱԿ (the (գ) is the place); L has no Harts entry',
                                             'p250 «Անսկիզբն բանդ անճառելի» is an Ողորմեա (E Ողր. Յրթ ԳԿ, J Ո ԳԿ, L Ողր. Յրթ ԳԿ) so its ԳԿ is right but it is not the Harts', 'place Ե of the same series is p267 «որ յանճառ աթոռ» ԴԿ (E ԴԿ, J (ե) ԴԿ; 2026 02-01)', 'pages p232/p250/p267 NOT viewed by me']}],
           'conflicts_not_proposed': [{**row(h), 'verdict': V[h][0], 'dissenting': V[h][2], 'why': sorted(X[h])} for h in conf]}, open(OUT + 'F15_mode_fixes.json', 'w'), ensure_ascii=False, indent=1)
json.dump({'counts': cnt, 'agree': agree, 'cal': cal, 'site_rows': site_rows, 'V': {h: list(v) for h, v in V.items()}, 'X': {h: sorted(w) for h, w in X.items()}}, open('/dev/stdout' if False else OUT + 'F15_evidence_rows.json', 'w'), ensure_ascii=False, indent=1, default=lambda o: dict(o))
print(dict(cnt), len(X), len(FIX))
for k, (a, n) in agree.items(): print(k, a, n)
print({k: tuple(v) for k, v in cal.items()})

# ---------------- markdown ----------------
def cell(x): return '-' if x in (None, '', {}) else str(x)
L = []
L.append('# F15: hymn modes double-checked against the other lists (read-only; nothing applied)\n')
L.append('Date 2026-11-25. Tool: `tools/f15_mode_check.py` (site repo; reads data/calendar/hymn_index.json, f2/reference_entries.json, directories_v4, sacredtradition parsed_round9.json, one engine dump). Machine-readable: `F15_mode_fixes.json` (28 mode fixes + 1 engine-link fix, all `proposed`), `F15_evidence_rows.json` (every examined hymn with every witness).\n')
L.append('## What was and was not readable\n')
L.append('* **Echmiadzin TOC (E)**: text layer, read via `f2/reference_entries.json` (994 entries). **Jerusalem MASTER TOC (J)**: text layer (819). **Sharagan List.pdf (L)**: image-only; I used the existing tesseract `hye` OCR entries (983), I did NOT re-OCR or view the PDF pages myself, so L is OCR with the known Ջ/Ձ, Տ/Կ repairs. **Krapar**: corpus modes (lowest rank, shares the old confusion). I read nothing from the web.')
L.append('* **Scan pages I viewed** (`sharagnots_pages/sharagnots_page_NNNN.jpg`, 1825x2750): 98, 443, 446, 447, 457, 460, 464. **Not viewed**: 99, 131-132, 142-145, 155-157, 232, 250, 267, 448-456, 458-459, 461-463, 465-466 (judged from the Unicode sequence, lists and headings only).')
L.append('* **Glyph resolution**: at 1825x2750 (about 5x on a margin label) the margin labels read «հրց», «մկ», «ճշ» etc. but the second glyph of Գ vs Դ (and Ձ vs Կ, Ա vs Բ) is NOT separable: on p464 and p460 both look like «գկ»/«դկ». Nothing here is decided from the glyph. What IS readable and decisive is the printed heading word: **Առաջին ձայն ԱՁ, Երկրորդ ձայն ԲՁ, Երրորդ ձայն ԳՁ, Չորրորդ ձայն ԴՁ, Առաջին կողմ ԱԿ, Աւագ կողմ ԲԿ, Վառ ձայն ԳԿ, Վերջ ձայն ԴԿ** (letter and half). The old heading rule used only the four ordinals and only the letter; the Կ-half names (Վառ, Վերջ, Աւագ) were never used.\n')
L.append('## Counts\n')
L.append('Examined set: %d hymns (union of: Unicode-first value contradicted by at least one list [51]; directory dissent [21]; low-confidence hymns on the item-d pages; every proposed fix; the item a/b hymns; same-opening site mismatches).\n' % len(X))
L.append('| verdict | hymns |\n|---|---|')
for k, lab in (('confirmed', 'confirmed (catalog agrees with what speaks; weak single-list/Krapar dissent noted)'), ('catalog_wrong', 'catalog wrong, fix proposed'), ('sources_disagree', 'sources disagree, left as is'), ('unwitnessed', 'unwitnessed (index only; no tag, heading, list, directory or site witness)')):
    L.append('| %s | %d |' % (lab, cnt.get(k, 0)))
L.append('\nProposed fixes by class: ' + ', '.join('%s %d' % (k, v) for k, v in collections.Counter(f['class'] for f in FIX).items()) + '. By confidence: ' + ', '.join('%s %d' % (k, v) for k, v in collections.Counter(f['confidence'] for f in FIX).items()) + '.\n')
L.append('### Agreement by source (over the examined set; BIASED: the set was chosen for disagreement, so these are not accuracy rates)\n')
L.append('| source | agrees with final value | speaks |\n|---|---|---|')
for k, (a, n) in agree.items(): L.append('| %s | %d | %d |' % (k, a, n))
L.append('\n### Calibration where a printed heading names the mode of the head hymn directly beneath it (truth = heading; n = head hymns the source speaks for)\n')
L.append('| source | agrees with heading | n |\n|---|---|---|')
for k, (a, n) in cal.items(): L.append('| %s | %d | %d |' % (k, a, n))
L.append('\nThe two Unicode-tag misses are p446 and p464 (tag Գ under «Վերջ ձայն»). The tag and Krapar err in the same two places; E has one miss in the sample. Reading: the tag is very reliable at the head hymns (31/33) but is not infallible, and its errors so far are Գ typed for a true Դ. For hymns that carry no heading nobody can adjudicate the tag against the lists except by block structure (below).\n')
L.append('## a. SH9e53940b8d (p464 «Առ քեզ աստուած հարցըն մերոց»)\n')
r = row('SH9e53940b8d')
L.append('Catalog ԳԿ (status printed_margin; old index ԴԿ). Unicode doc text `%s` types **գկ**. Page p464 (viewed): the right column is headed **«Հարց․ Վերջ ձայն»** and this hymn is its head (margin հրց + a Գ/Դ glyph I cannot separate). Lists: E ԴԿ, J ԴԿ, L ԴԿ; Krapar ԴԿ. Directories: none names it by a unique opening. Verdict: **catalog wrong -> ԴԿ** (heading + 3 lists + Krapar + old index = 6 against the single typed tag). The same series: p264 «Վերջ ձայն» = ԴԿ, p498 = ԴԿ; p460 «Վառ ձայն» = ԳԿ (SH02867ef58a, confirmed by E, J, L, Krapar).\n' % r['unicode_text'])
L.append('Same class found: **SH03d9daeb84** (p446 «Օրհնութիւն՝ Վերջ ձայն», tag գկ, Krapar and old index ԴԿ, lists silent) -> ԴԿ.\n')
L.append('## b. Harts «Անսկիզբն բանդ անճառելի» (2026-11-29)\n')
L.append('The opening is not a Harts. The catalog has four hymns that begin «Անսկիզբն բանդ»:\n')
L.append('| id | page | part | catalog | E | J | L | note |\n|---|---|---|---|---|---|---|---|')
for hid, note in (('SH4efac8410c', 'Voghormya of the Resurrection series'), ('SH6a4ac17055', '**Harts**, Resurrection series, place Գ (directories: «Հրց. Յար. ակ. Գ. Անսկիզբն Բանդ»)'), ('SH64e3117925', 'Voghormya «անճառելի» (where the engine landed, linked_section 0.65)'), ('SHe09834d1eb', '**Harts**, Resurrection series, place Ե (directory 2026-02-01 «Հրց. Յար. դկ. Ե. Անսկիզբն բանդ»)')):
    r = row(hid); L.append('| %s | %s | %s | %s | %s | %s | %s | %s |' % (hid, r['pages'], r['category'], r['catalog'], cell(r['E']), cell(r['J']), cell(r['L']), note))
L.append('\nWhat each source says for each place: E «Անսկիզբն Բանդ մարմնացար» Հարց Յրթ ԱԿ [244]; «Անսկիզբն Բանդ որ յանճառ» Հարց Յրթ ԴԿ [283]; «Անսկիզբն Բանդ անճառելի» **Ողր.** Յրթ ԳԿ [265]; J «Անսկիզբն բանդ (գ)» Հ ԱԿ [471], «(ե)» Հ ԴԿ [559], «անճառելի» Ո ԳԿ [519]; L «անճառելի» Ողր. Յրթ ԳԿ [455] (no Harts entries). The Tonatsoyts/directory line is «Հրց. Յար. ակ. Գ. Անսկիզբն Բանդ»: Harts, Resurrection series, **ԱԿ, place Գ** (the «անճառելի» is the engine\'s own completion, not in the directory). So: the label ԳԿ of p250 is **confirmed** (three lists) for that Voghormya hymn, and the Tonatsoyts ԱԿ is **confirmed** by p232 (E ԱԿ, J ԱԿ (գ)). The defect is the engine link, not a mode: proposed `engine_link_fix` in the JSON (2026-11-29 Harts -> SH6a4ac17055 p232). I did not view p232/p250/p267. Rule R-SAME-HYMN-DUPLICATES (same opening at several places) applies, but here the places differ in part (Harts vs Voghormya) so the part word must pick the place.\n')
L.append('## c. Site (sacredtradition.am) vs engine, Գ/Դ and Ձ/Կ mismatches\n')
gz = [x for x in site_rows if x[9] in ('Գ/Դ', 'Ձ/Կ')]
L.append('With the engine as it is now (dump of the 63 sampled dates), %d non-Orhnutyun parts differ in mode from the site; %d are Գ/Դ or Ձ/Կ pairs (the F10 report counted 12 of 52 on an earlier engine). In %d of them the engine and the site name the SAME opening, so the difference is a pure mode label; the others are the engine choosing another hymn than the site (a series-place/selection matter, not a mode defect):\n' % (len([x for x in site_rows]), len(gz), len([x for x in gz if x[8]])))
L.append('| date | part | site mode (series) | engine mode | hymn | same opening | verdict |\n|---|---|---|---|---|---|---|')
for x in gz:
    ids = [h['id'] for h in hy if x[7] in h['pages'] and same_open(x[6], h['incipit'])]
    v = V.get(ids[0]) if ids else None
    L.append('| %s | %s | %s (%s) | %s | %s p%s %s | %s | %s |' % (x[0], x[1], x[2], cell(x[3]), x[5], x[6][:22], x[7], ids[:1], 'yes' if x[8] else 'no', ('%s -> %s' % (v[0], v[1])) if (x[8] and v) else 'engine picked a different hymn'))
L.append('\nSame-opening cases in detail: **SHd1dfba52a6** (p304 Harts, 2026-06-13): catalog ԳՁ from tag հ/գձ; site ԴՁ, E ԴՁ, J ԴՁ, Krapar ԴՁ, old index ԴՁ -> Unicode tag against five sources: **sources disagree**. **SHf1e2cf36ef** (p305, 2026-06-13): tag տ/գձ, site ԴՁ, J ԴՁ vs E ԳՁ, Krapar ԳՁ: sources disagree. **SHaa886516ae** (p414 Mankunk, 2026-10-29): tag գկ vs site ԴԿ, E ԴԿ, J ԴԿ, Krapar ԴԿ, directories ԴԿ (5 days): sources disagree (the tag alone for Գ). **SH7c5d6fee26** (p231, 2026-07-05): catalog ԱՁ from the course text (Findikyan LS323 p52, Resurrection series 1/7) vs E ԱԿ, L ԱԿ, site ԱԿ: sources disagree (course text, the owner\'s authoritative text, ranks first; left). **SH31d8a1e226** (p404, 2026-10-31): catalog ԴՁ (Krapar ԴՁ) vs site ԴԿ and J ԴԿ: sources disagree (no tag, no E). **SH9e53940b8d** (2026-10-27): engine picked it for a ԴԿ place; the site names another hymn; its label is fixed in (a).\n')
L.append('## d. Item-d pages (99, 131-132, 142-145, 155-157, 448-466)\n')
dd = [h for h in X if 'item_d_pages_low_confidence' in X[h]]
L.append('%d hymns on these pages are index-only, single-list or low confidence. Result: %s.\n' % (len(dd), ', '.join('%s %d' % (k, v) for k, v in collections.Counter(V[h][0] for h in dd).items())))
L.append('* **pp. 99, 131-132, 142-145, 155-157** (the penitence/Aghtsmi Harts blocks ԱՁ, ԳՁ, ԴՁ, ԴԿ): every hymn that has a list witness agrees with its block (E-confirmed in each block: p99 ԱՁ, p131-132 ԳՁ, p142-145 ԴՁ, p155-157 ԴԿ). The weak list dissents there are single J/L readings against E (e.g. SH5ec2584738 J ԲՁ, SHfe32d809cc L ԴԿ, SH774f2e4e7b L ԴԿ, SH0adde19f2a J ԴՁ, SHc66af36764 J ԳՁ, SH0b4cac2211 J ԲՁ): **confirmed**. The index-only hymns on pp. 99-157 (Gordzk/Harts/Voghormya with no list entry: p99 SH5a414e6222, p132 SH700e847d1e, p142 SH326400d2bf, SHf648b7008f, SH26bb5acda5, p143 SHba430a6528, p144 SHe1dab8fb23, SH8b1b849699, p145 SH3d3229147d, SH8d7ada145f, p156 SH3e2084e3d1, p157 SH38613aee45) take the block mode and are **unwitnessed**: nothing contradicts the block, nothing confirms them either. Four more unwitnessed ones sit in 448-466 (p455 SH0b8c3e46dc, SHe62f0a85ae; p461 SHfa877ef05e, SH10c92dd730; p464 SH99d6bad5df; they sit inside blocks whose head is confirmed). SH0b4cac2211 (p156) is a lone J ԲՁ reading against an index-only ԴԿ in an E-confirmed ԴԿ block: counted as sources disagree, left. Pages 131-132 place-letter ambiguity (three same-opening heads) is a place question, unrelated to mode.')
L.append('* **pp. 448-466** (Harts of the martyrs, eight blocks): all eight block heads are consistent (heading = tag = lists) except p464 (see a). The tails of blocks are where the catalog is wrong: the heading-span rule put the tail hymns that PRECEDE a heading on the page into the next block (p457 two hymns, p453 one hymn), the Վառ block p460-461 still has three hymns at the old ԴԿ, and the block of p447-448 (tail of the Orhnutyun «Վերջ ձայն») is labelled ԳՁ. All in the fix list with their evidence and confidence (the p447-448 group is `low`: J/L list dissents plus block structure, no printed label).\n')
L.append('## Other hymns of the same classes\n')
L.append('1. **Unicode-first value against the lists** (51 hymns): after the fixes above, the remaining ones are tag Գ (or Ձ/Կ) against E/J/L/Krapar/old index/directories that all say Դ. They are listed below as sources disagree and are NOT changed: the owner\'s order puts the Unicode margin tag first, the calibration shows the tag errs at least at the two Վերջ heads, but there is no printed word to adjudicate the others. The strongest candidates for the owner\'s eye are those where E and J and L and a directory all agree against the tag (marked *).')
L.append('2. **Stacked tags** (p501-504, SH83c69ee4ff, SH4176da5132, SH1994bda89d, SHf9ce429e39): the Unicode text prints two modes with a Gospel abbreviation, e.g. `(բկ)/(դկ)/(մատ)`; the code takes the first. E and L give the second letter (ԴԿ). The hymn is printed for two modes; not a Գ/Դ error. Left; a decision on the ruling for two-mode hymns is needed.')
L.append('3. **p98 SH2a2498ec30**: the Unicode doc types «(գկ)» though the page shows no mode label beside it: fixed to ԱՁ (see fixes).\n')
L.append('### Sources disagree (not changed)\n')
L.append('| id | p | part | catalog (status) | Unicode tag | E | J | L | Krapar | directory days | dissenting |\n|---|---|---|---|---|---|---|---|---|---|---|')
for h in conf:
    r = row(h); star = '*' if (r['E'] and r['J'] and r['L'] and len({r['E'], r['J'], r['L']}) == 1 and r['E'] != r['catalog']) else ''
    L.append('| %s%s | %s | %s | %s (%s) | %s | %s | %s | %s | %s | %s | %s |' % (h, star, ','.join(map(str, r['pages'])), (r['category'] or '-')[:8], r['catalog'], r['status'][:10], cell(r['unicode_tag']), cell(r['E']), cell(r['J']), cell(r['L']), cell(r['krapar']), (str(r['directory']) if r['directory'] else '-'), ', '.join(V[h][2])))
L.append('\n## What remains in conflict\n')
L.append('* %d hymns where the Unicode tag (or the course text) stands alone against several other sources; no printed heading adjudicates them. Reading the margin glyph is impossible at the available resolution; the Tonatsoyts line for a day naming the hymn (directories) is the only independent printed witness, and it sides with the lists in most of these.' % len(conf))
L.append('* The 8 hymns of p447-448 and 11 of p442-443 rest on block structure (printed headings and the series order), not on a per-hymn label; the 4+ without any list entry are confidence `low`/`medium`.')
L.append('* 16 examined hymns are unwitnessed (index only).')
L.append('* The engine link for the Harts «Անսկիզբն բանդ» (2026-11-29, and the same Resurrection-series place on other dates) is an engine fix, not a mode fix.')
open(OUT + 'F15_MODE_CHECK.md', 'w').write('\n'.join(L) + '\n')
