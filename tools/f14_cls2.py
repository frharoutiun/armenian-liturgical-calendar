# F14 (read-only analysis). Run order: python3 tools/f14_prep.py; node tools/f14_dump.mjs f14_work/dates.json f14_work/engine.json; python3 tools/f14_analyze.py; python3 tools/f14_final.py   (F14_WORK sets the work dir)
import os,sys
W=os.environ.get('F14_WORK','f14_work')
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from f14_cls import *
def sq(s): return re.sub(r'[\s\-]+','',s)
def title(t): return re.split(r'[:։]',t)[0]
def caps(t):
  L=[ch for ch in title(t) if ch.isalpha()]
  return (sum(ch.isupper() for ch in L)/len(L)) if L else 0
ORD=r'(?:[Ա-Ֆ]{1,3})'
def feast_caps_key(t):
  s=sq(title(t))
  for key,name in [('ԲՈՒՆԲԱՐԵԿԵՆԴԱՆ','Barekendan (Sunday before Lent)'),('ԽԱՉՎԵՐԱՑ','Exaltation of the Cross'),('ԾԱՂԿԱԶԱՐԴ','Palm Sunday (Tsaghkazard)'),('ՊԱՅԾԱՌԱԿԵՐՊ','Transfiguration (Vardavar)'),('ՅԱՐՈՒԹԻՒՆ','Easter'),('ՎԵՐԱՓՈԽ','Dormition (Assumption)'),('ՏԵԱՌՆԸՆԴԱՌԱՋ','Candlemas (Tearnentaraj)'),('ԾՆՆ','Nativity-Theophany')]:
    if key in s: return name
  return 'other caps'
def classify(k,v):
  t=v['commemoration']; off=v['easter_offset']; sun=v['weekday']=='Կիր'; T=sq(t); ti=sq(title(t))
  if caps(t)>0.6: return ('major_feast_printed_in_capitals', feast_caps_key(t))
  if sun:
    if re.match(r'Ա?\s*կիր',t) or True:
      pass
    if -48<=off<=-7: return ('sunday_great_lent','')
    if off==-49: return ('sunday_barekendan','')
    if 0<=off<=49: return ('sunday_easter_to_pentecost', '')
    if off<-49: return ('sunday_before_lent_nativity_cycle','')
    if re.search(r'կիր\.?\s*զկնի',t): return ('sunday_after_feast_series','')
    return ('sunday_other','')
  if 1<=off<=6: return ('easter_octave_weekday','')
  if 7<=off<=48: return ('easter_season_weekday','')
  if 49<off<=55: return ('pentecost_week_weekday','')
  m=re.match(r'\s*('+ORD+r')\.?\s*օր\s+([^:։]*)',t)
  if m:
    noun=re.sub(r'\s+','',m.group(2))
    noun=sq(noun)
    if 'պահոց' in noun or 'Պահոց' in noun: return ('numbered_fast_day', noun.replace('պահոց','').replace('Պահոց','')or'?')
    return ('numbered_feast_day', noun)
  if re.match(r'Պահք',t):
    rest=t.split(':',1)[1].strip() if ':' in t else ''
    return ('plain_fast_day_with_saint' if rest else 'plain_fast_day','')
  if 'Տօն է' in t[:8]: return ('feast_ton_e','')
  if re.search(r'վկայ|Մարտիրոս',t): return ('martyrs','')
  if re.match(r'\s*Սր\s*բ',t) or 'Սրբ' in sq(t)[:12]: return ('saints','')
  return ('other','')
