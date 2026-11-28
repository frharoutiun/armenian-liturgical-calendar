# F14 (read-only analysis). Run order: python3 tools/f14_prep.py; node tools/f14_dump.mjs f14_work/dates.json f14_work/engine.json; python3 tools/f14_analyze.py; python3 tools/f14_final.py   (F14_WORK sets the work dir)
import os,sys
W=os.environ.get('F14_WORK','f14_work')
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import json,collections,re,datetime
from f14_rule import *
OUT='/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/site_build/'
R=[d for d in D if not d['text_gap']]
YRS=sorted({d['year'] for d in D})
def rate(a): n=len(a); m=sum(x['mk'] for x in a); return {'n':n,'mk':m,'rate':round(m/n,3) if n else None}
def A(d): return 'assign' if d['eng_status'] in('present','from_rubric') else ('not_applicable' if d['eng_status']=='not_applicable' else 'not_in_data')
res={'generated':datetime.date.today().isoformat(),'method':{}}
res['totals']={'directory_days':len(D),'years':YRS,'text_gap_days_excluded':[d['date'] for d in D if d['text_gap']],
 'days_with_printed_mankunk_any_tag':sum(d['mk'] for d in D),
 'oracle_parse_misses_recovered_from_raw_text':[d['date'] for d in D if d['mk'] and not d['mk_oracle']],
 'days_mankunk_only_in_combined_tag':sum(d['mk_combined_only'] for d in D),
 'days_plain_mankunk_tag':sum(d['mk_plain'] for d in D),
 'sundays':rate([d for d in D if d['sunday']]),'non_sundays':rate([d for d in D if not d['sunday']]),
 'sundays_plain_tag_only':sum(1 for d in D if d['sunday'] and d['mk_plain']),
 'non_sundays_plain_tag_only':sum(1 for d in D if not d['sunday'] and d['mk_plain'])}
res['by_weekday']={w:rate([d for d in D if d['weekday']==w]) for w in ['Կիր','Բշ','Գշ','Դշ','Եշ','Ուր','Շբ']}
res['by_year']={y:rate([d for d in D if d['year']==y]) for y in YRS}
res['by_year_sundays']={y:rate([d for d in D if d['year']==y and d['sunday']]) for y in YRS}
res['by_engine_main_kind']={k:rate([d for d in D if d['eng_kind']==k]) for k in sorted({d['eng_kind'] for d in D})}
res['by_easter_offset_week']={}
for d in D: pass
b=collections.defaultdict(list)
for d in D: b[d['off']//7].append(d)
res['by_easter_offset_week']={str(k):rate(v) for k,v in sorted(b.items())}
cl=collections.defaultdict(list)
for d in D: cl[ckey(d)].append(d)
res['by_class']={}
for k,v in sorted(cl.items()):
  res['by_class'][k]={**rate(v),'per_year':{y:'%d/%d'%(sum(x['mk'] for x in v if x['year']==y),sum(1 for x in v if x['year']==y)) for y in YRS},
    'text_gap_n':sum(x['text_gap'] for x in v)}
res['canon_mankunk_presence']={
 'definition':'canons reached by the resolved section ids of the day\'s other printed hymns (oracle resolution.section/best_sections -> hymn_index sections -> canon); canon counted as Mankunk-bearing if hymn_index has a hymn with category Մանկունք (same as master_sharagnots_complete canon_type) in that canon',
 'non_sunday_days':{'canon_has_mankunk_type & printed':sum(1 for d in D if not d['sunday'] and d['canon_has_mankunk_catalog'] and d['mk']),
 'canon_has_mankunk_type & not printed':sum(1 for d in D if not d['sunday'] and d['canon_has_mankunk_catalog'] and not d['mk'] and not d['text_gap']),
 'no_mankunk_type_in_canons & printed':sum(1 for d in D if not d['sunday'] and not d['canon_has_mankunk_catalog'] and d['mk']),
 'no_mankunk_type_in_canons & not printed':sum(1 for d in D if not d['sunday'] and not d['canon_has_mankunk_catalog'] and not d['mk'] and not d['text_gap'])},
 'sundays':{'canon_has & printed':sum(1 for d in D if d['sunday'] and d['canon_has_mankunk_catalog'] and d['mk']),'canon_has & not printed':sum(1 for d in D if d['sunday'] and d['canon_has_mankunk_catalog'] and not d['mk']),'no_canon_mk & printed':sum(1 for d in D if d['sunday'] and not d['canon_has_mankunk_catalog'] and d['mk']),'no_canon_mk & not printed':sum(1 for d in D if d['sunday'] and not d['canon_has_mankunk_catalog'] and not d['mk'])}}
# the 9 printing Sundays
res['printing_sundays']=[{k:d[k] for k in('date','weekday','off','commem','mk_plain','mk_combined_only')} for d in D if d['sunday'] and d['mk']]
# Lord's / major feasts individually
res['major_feasts_printed_in_capitals']=[{k:d[k] for k in('date','year','weekday','fine','mk','commem')} for d in D if d['coarse']=='major_feast_printed_in_capitals']
# year consistency
def groups(keyf,filt):
  g=collections.defaultdict(list)
  for d in R:
    if filt(d): g[keyf(d)].append(d)
  return g
dis=[]
for name,keyf,filt in [('easter_offset',lambda d:d['off'],lambda d:-70<=d['off']<=56),('fixed_date+title',lambda d:(d['fixed'],re.sub(r'[\s\-]+','',d['commem'])[:14]),lambda d:not(-70<=d['off']<=56))]:
  g=groups(keyf,filt)
  tot=0;bad=0
  for k,v in g.items():
    if len(v)<3: continue
    tot+=1
    ms={x['mk'] for x in v}
    if len(ms)>1:
      bad+=1
      dis.append({'keying':name,'key':str(k),'n':len(v),'printing':[x['date'] for x in v if x['mk']],'not_printing':[x['date'] for x in v if not x['mk']],'sunday_status_differs':len({x['sunday'] for x in v})>1,'only_2019_differs':all(x['year']==2019 for x in (v if sum(x['mk'] for x in v)<=1 and True else []) if x['mk']) and sum(x['mk'] for x in v)<=1})
  res.setdefault('consistency_totals',{})[name]={'groups_with_>=3_years':tot,'groups_with_disagreement':bad}
res['consistency_disagreements']=dis
# engine compare
cm=collections.Counter((d['mk'],A(d)) for d in R)
res['engine_vs_directory']={'definition':'engine assigns = canon.parts mankunk status present|from_rubric; text-gap days excluded','confusion':{('dir_prints' if k[0] else 'dir_none')+'|engine_'+k[1]:v for k,v in cm.items()}}
def lst(f): return sorted(d['date'] for d in R if f(d))
mA=collections.defaultdict(list); mB=collections.defaultdict(list); agree=collections.Counter()
for d in R:
  k=ckey(d)
  if not d['mk'] and A(d)=='assign': mA[k].append(d)
  if d['mk'] and A(d)!='assign': mB[k+'|engine_'+A(d)].append(d)
  if not d['mk'] and A(d)=='not_applicable': agree[k]+=1
res['engine_assigns_but_directory_prints_none']={k:{'n':len(v),'of_class':len(cl[k]),'by_year':dict(collections.Counter(x['year'] for x in v)),'by_engine_source':dict(collections.Counter(x['eng_source'] for x in v)),'dates':sorted(x['date'] for x in v)} for k,v in sorted(mA.items(),key=lambda kv:-len(kv[1]))}
res['engine_says_na_or_missing_but_directory_prints']={k:{'n':len(v),'dates':sorted(x['date'] for x in v)} for k,v in sorted(mB.items(),key=lambda kv:-len(kv[1]))}
res['engine_not_applicable_and_directory_none_by_class']=dict(agree)
# also engine status distribution when directory none, per class (not_in_data)
res['engine_not_in_data_when_directory_none']=dict(collections.Counter(ckey(d) for d in R if not d["mk"] and A(d)=="not_in_data"))
# proposed rule in-sample and held-out
lab,cls,ovo,ovf=derive(D)
res['rule']={'class_labels_all_years':{k:{'label':lab[k],'n':cls[k][0],'mk':cls[k][1]} for k in sorted(cls)},'overrides_all_years':{'easter_offset_NA':sorted(ovo),'fixed_date_NA':sorted(ovf)}}
ins=collections.Counter();insw=[]
for d in R:
  p,why=predict(d,lab,ovo,ovf); ins[(p,d['mk'])]+=1
  if (p=='NA' and d['mk']) or (p=='AP' and not d['mk']): insw.append(d['date']+' '+p+' '+ckey(d))
res['rule']['in_sample_confusion']={p+'|'+('prints' if m else 'none'):v for (p,m),v in ins.items()}
res['rule']['in_sample_errors']=insw
# engine's own NA vs same data
ec=collections.Counter(('NA' if A(d)=='not_applicable' else 'assign/missing' ,d['mk']) for d in R)
res['rule']['engine_current_confusion']={a+'|'+('prints' if m else 'none'):v for (a,m),v in ec.items()}
ho={}
splits={'A_train_2013-2017_test_2019-2026':([2013,2015,2016,2017],[2019,2020,2022,2026]),'B_train_2019-2026_test_2013-2017':([2019,2020,2022,2026],[2013,2015,2016,2017])}
for y in YRS: splits['LOYO_test_%d'%y]=([x for x in YRS if x!=y],[y])
for nm,(tr,te) in splits.items():
  r,w,lb,o1,o2=evaluate([d for d in D if d['year'] in tr],[d for d in D if d['year'] in te])
  ho[nm]={'confusion':{p+'|'+('prints' if m else 'none'):v for (p,m),v in r.items()},'errors':[list(x) for x in w],'derived_overrides':{'easter_offset':sorted(o1),'fixed_date':sorted(o2)},'NA_classes':sorted(k for k,v in lb.items() if v=='NA'),'AP_classes':sorted(k for k,v in lb.items() if v=='AP'),'mixed_classes':sorted(k for k,v in lb.items() if v=='mixed')}
res['rule']['held_out']=ho
RAW=json.load(open(W+'/raw.json'))
M=r'ՅՈՒՆՈՒԱՐ|ՓԵՏՐՈՒԱՐ|ՄԱՐՏ|ԱՊՐԻԼ|ՄԱՅԻՍ|ՅՈՒՆԻՍ|ՅՈՒԼԻՍ|ՕԳՈՍՏՈՍ|ՍԵՊՏԵՄԲԵՐ|ՀՈԿՏԵՄԲԵՐ|ՆՈՅԵՄԲԵՐ|ԴԵԿՏԵՄԲԵՐ'
ap=collections.defaultdict(collections.Counter)
for d in R:
  if lab.get(ckey(d))=='AP' and d['fixed'] not in ovf and d['off'] not in ovo:
    g=bool(re.search(M,RAW[d['date']])); ap[d['year']][('garbled' if g else 'clean')+('|prints' if d['mk'] else '|none')]+=1
res['AP_class_days_outside_overrides_by_year_and_text_garbling']={y:dict(c) for y,c in ap.items()}
res['AP_class_none_days']=[d['date']+' '+ckey(d)+' '+d['commem'][:30] for d in R if lab.get(ckey(d))=='AP' and d['fixed'] not in ovf and d['off'] not in ovo and not d['mk']]
json.dump(res,open(OUT+'F14_mankunk_days.json','w'),ensure_ascii=False,indent=1)
print('ok')
