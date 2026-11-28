# F14 step 1: write dates.json (all directory dates) and raw.json (full day text from directories_v3/v4 day files) into $F14_WORK (default ./f14_work).
import json,glob,os
W=os.environ.get('F14_WORK','f14_work'); os.makedirs(W,exist_ok=True)
P='/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/'
o=json.load(open(P+'directories_v4/oracle.json'))['days']
json.dump(sorted(o),open(W+'/dates.json','w'))
raw={}
for f in glob.glob(P+'directories_v3/20*_days.json')+glob.glob(P+'directories_v4/20*_days_v2.json'):
  d=json.load(open(f))
  for e in (d['days'] if isinstance(d['days'],list) else d['days'].values()):
    if e['date'] in o: raw[e['date']]=e['raw']
json.dump(raw,open(W+'/raw.json','w'),ensure_ascii=False)
print(len(o),len(raw))
