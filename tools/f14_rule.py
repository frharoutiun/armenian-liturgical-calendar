# F14 (read-only analysis). Run order: python3 tools/f14_prep.py; node tools/f14_dump.mjs f14_work/dates.json f14_work/engine.json; python3 tools/f14_analyze.py; python3 tools/f14_final.py   (F14_WORK sets the work dir)
import os,sys
W=os.environ.get('F14_WORK','f14_work')
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import json,collections,re,sys
D=json.load(open(W+'/days.json'))
for d in D:
  f=d['fine'].replace('Ս.','')
  d['fine2']={'Խաչի':'Khach(Cross)fast','Յիսնակի':'Yisnaki','Յիսնակաց':'Yisnaki'}.get(f,f)
  if d['fine2']=='Yisnaki': d['fine2']='Յիսնակ'
def band(o):
  return 'before-49' if o<-49 else 'Barekendan' if o==-49 else 'lent' if o<=-7 else 'easter-pentecost' if o<=49 else 'after-pentecost'
def ckey(d):
  if d['coarse'].startswith('sunday'):
    return 'sunday/'+band(d['off'])
  if d['coarse'] in('major_feast_printed_in_capitals','numbered_feast_day'): return d['coarse']+'/'+d['fine']
  if d['coarse']=='numbered_fast_day': return 'numbered_fast_day/'+d['fine2']
  return d['coarse']
def derive(train):
  cls=collections.defaultdict(lambda:[0,0])
  for d in train:
    if d['text_gap']: continue
    k=ckey(d); cls[k][0]+=1; cls[k][1]+=d['mk']
  lab={}
  for k,(n,m) in cls.items():
    r=m/n
    lab[k]='NA' if (r<=0.05 and n>=4) else 'AP' if (r>=0.95 and n>=4) else 'mixed' if n>=4 else 'insufficient'
  # overrides: groups in non-NA classes where all train days lack mk
  ov_off=collections.defaultdict(list); ov_fix=collections.defaultdict(list)
  for d in train:
    if d['text_gap'] or lab.get(ckey(d))=='NA': continue
    ov_off[d['off']].append(d)
    ov_fix[d['fixed']].append(d)
  ovo={k for k,v in ov_off.items() if len(v)>=3 and not any(x['mk'] for x in v)}
  ovf={k for k,v in ov_fix.items() if len(v)>=3 and not any(x['mk'] for x in v)}
  return lab,cls,ovo,ovf
def predict(d,lab,ovo,ovf):
  if d['fixed'] in ovf: return 'NA','override-fixed-date'
  if d['off'] in ovo: return 'NA','override-easter-offset'
  l=lab.get(ckey(d),'insufficient')
  return (l,'class')
def evaluate(train,test):
  lab,cls,ovo,ovf=derive(train)
  r=collections.Counter(); wrong=[]
  for d in test:
    if d['text_gap']: continue
    p,why=predict(d,lab,ovo,ovf)
    r[(p,d['mk'])]+=1
    if (p=='NA' and d['mk']) or (p=='AP' and not d['mk']): wrong.append((d['date'],p,why,ckey(d),d['commem'][:40]))
  return r,wrong,lab,ovo,ovf
if __name__=='__main__':
  Y=sorted({d['year'] for d in D})
  splits={'A train 2013-2017 / test 2019-2026':([2013,2015,2016,2017],[2019,2020,2022,2026]),
          'B train 2019-2026 / test 2013-2017':([2019,2020,2022,2026],[2013,2015,2016,2017])}
  for y in Y: splits['LOYO test %d'%y]=([x for x in Y if x!=y],[y])
  for nm,(tr,te) in splits.items():
    r,w,lab,ovo,ovf=evaluate([d for d in D if d['year'] in tr],[d for d in D if d['year'] in te])
    print(nm,dict(r),'falseNA/AP',len(w),'| ovo',sorted(ovo),'ovf',sorted(ovf))
    if nm.startswith('A') or nm.startswith('B'): print('  ',w[:30])
