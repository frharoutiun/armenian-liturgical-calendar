# F14 (read-only analysis). Run order: python3 tools/f14_prep.py; node tools/f14_dump.mjs f14_work/dates.json f14_work/engine.json; python3 tools/f14_analyze.py; python3 tools/f14_final.py   (F14_WORK sets the work dir)
import os,sys
W=os.environ.get('F14_WORK','f14_work')
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import json,re,collections
O=json.load(open('/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/directories_v4/oracle.json'))['days']
RAW=json.load(open(W+'/raw.json'))
def mk_oracle(v): return any(p.startswith('mankunk') for p in v['parts'])
def mk_fixed(k,v): return mk_oracle(v) or bool(re.search('Մնկ',RAW[k]))
def norm(s): return re.sub(r'[\s\-]+','',s)
LORD=['ԾՆՆԴԵԱՆ ԵՒ ԱՍՏՈՒԱԾԱՅԱՅՏ','ՏԵԱՌՆԸՆԴԱՌԱՋ','ՏԵԱՌՆԸՆԴԱՌԱՋ','ՅԱՐՈՒԹԻՒՆ','ՀԱՄԲԱՐՁՄԱՆ','ՀՈԳԵԳԱԼՈՒՍՏ','ՊԱՅԾԱՌԱԿԵՐՊ','ԽԱՉՎԵՐԱՑ','ԾԱՂԿԱԶԱՐԴ','ԱՒԵՏԻՍ','ԱՒԱԳ']
