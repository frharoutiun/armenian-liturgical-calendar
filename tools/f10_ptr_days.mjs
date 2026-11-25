// F10: per-day facts of the oracle years for tools/f10_build_pointers.py (writes /tmp/f10/ptr_days.json). Rule layer off while measuring.
import { createCalendar } from '../engine/calendar.mjs';
import fs from 'node:fs';
globalThis.__F10_OFF=true;
const root=new URL('../',import.meta.url);
const cal=await createCalendar({baseUrl:new URL('engine/',root).href,dataUrl:new URL('data/calendar/',root).href});
const O=JSON.parse(fs.readFileSync('/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/directories_v4/oracle.json','utf8')).days;
const MODES=['ԱՁ','ԱԿ','ԲՁ','ԲԿ','ԳՁ','ԳԿ','ԴՁ','ԴԿ'], SER={'Ա':0,'Բ':1,'Գ':2,'Դ':3,'Ե':4,'Զ':5};
const out={};
for(const y of [2013,2015,2016,2017,2019,2020,2022,2026]){
  const days=[];
  for(let i=0;i<366;i++){const d=new Date(Date.UTC(y,0,1+i));if(d.getUTCFullYear()!==y)break;const iso=d.toISOString().slice(0,10);
    const r=cal.resolveDay(iso);const orh=r.canon.parts.find(p=>p.part==='orhnutyun');
    const o=O[iso]&&O[iso].parts&&O[iso].parts.harts;
    days.push({iso,wd:r.weekday,eo:r.easterOffset,fast:r.fasting.status,orh:orh&&orh.source,ck:(r.commemorations[0]||{}).kind,
      pos:o&&o.series_no in SER&&MODES.includes(o.mode)?MODES.indexOf(o.mode)*6+SER[o.series_no]:null,okind:o&&o.kind,omode:o&&o.mode,oser:o&&o.series_no});}
  out[y]=days;}
fs.writeFileSync('/tmp/f10/ptr_days.json',JSON.stringify(out));console.log('ok');
