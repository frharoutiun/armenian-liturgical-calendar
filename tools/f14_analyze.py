# F14 (read-only analysis). Run order: python3 tools/f14_prep.py; node tools/f14_dump.mjs f14_work/dates.json f14_work/engine.json; python3 tools/f14_analyze.py; python3 tools/f14_final.py   (F14_WORK sets the work dir)
import os,sys
W=os.environ.get('F14_WORK','f14_work')
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import sys,json,re,collections,statistics
from f14_cls2 import *
S='/Users/frharoutiun/Documents/Church/Coding/07 - Liturgical Calendar Site/data/calendar/'
E=json.load(open(W+'/engine.json'))
HI=json.load(open(S+'hymn_index.json'))
sec2canon={s['id']:s['canon'] for s in HI['sections']}
canon_mk=collections.defaultdict(int)
for h in HI['hymns']:
  if h.get('category')=='Մանկունք': canon_mk[h['canon']]+=1
CP=json.load(open(S+'canon_parts.json'))['canons']
canon_mk_parts={c for c,v in CP.items() if any(x['part']=='mankunk' for x in v['hymns'])}
def sparse(v):
  ks=set(p.split('#')[0] for p in v['parts'])
  return not (ks & {'hampartsi','mankunk+hampartsi','jashoo','mankunk+jashoo'})
days=[]
for k,v in sorted(O.items()):
  cat=classify(k,v)
  mk=mk_fixed(k,v)
  mkplain=any(p=='mankunk' or p.startswith('mankunk#') for p in v['parts'])
  secs=set()
  for p,pv in v['parts'].items():
    if p.startswith('mankunk'): continue
    r=pv.get('resolution') or {}
    for s in ([r.get('section')] if r.get('section') else [])+(r.get('best_sections') or []):
      secs.add(s)
  canons={sec2canon.get(s,s) for s in secs}
  hascat=any(c in canon_mk for c in canons); hasparts=any(c in canon_mk_parts for c in canons)
  e=E[k]
  mkpart=e['mk'][0]
  main=next((x for x in e['kinds'] if x.endswith('/main')),'none').split('/')[0]
  gap = sparse(v) and not mk and not v['commemoration'].startswith('ԾԱՂԿԱԶԱՐԴ') and not re.match(r'ԲՈՒՆ',v['commemoration'])
  days.append(dict(date=k,year=v['year'],weekday=v['weekday'],sunday=v['weekday']=='Կիր',off=v['easter_offset'],fixed=v['fixed_key'],
    commem=v['commemoration'][:90],coarse=cat[0],fine=cat[1],mk=mk,mk_oracle=mk_oracle(v),mk_plain=mkplain,mk_combined_only=mk and not mkplain,
    text_gap=gap,n_canons=len(canons),canon_has_mankunk_catalog=hascat,canon_has_mankunk_parts=hasparts,
    eng_status=mkpart['status'],eng_source=mkpart['source'],eng_n=mkpart['n'],eng_kind=main,eng_fast=e['fast']))
json.dump(days,open(W+'/days.json','w'),ensure_ascii=False)
print(len(days),sum(d['mk'] for d in days),sum(d['text_gap'] for d in days))
