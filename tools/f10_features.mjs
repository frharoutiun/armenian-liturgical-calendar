// F10: per-day features of the printed-directory days (class, weekday, mode, season ...) for tools/f10_learn_rules.py. Rules layer OFF while measuring.
import { createCalendar } from '../engine/calendar.mjs';
import { categoryOf, setCategoryWords } from '../engine/category.mjs';
import fs0 from 'node:fs';
setCategoryWords(JSON.parse(fs0.readFileSync(new URL('../data/calendar/category_words.json', import.meta.url))));
globalThis.__F10_OFF = true;
import fs from 'node:fs';
const root=new URL('../',import.meta.url);
const cal=await createCalendar({baseUrl:new URL('engine/',root).href,dataUrl:new URL('data/calendar/',root).href});
const oracle=JSON.parse(fs.readFileSync('/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/directories_v4/oracle.json','utf8')).days;
const out={};
for(const [iso,o] of Object.entries(oracle)){
  let r;try{r=cal.resolveDay(iso)}catch(e){continue}
  out[iso]={year:o.year,wd:r.weekday,dayMode:r.mode&&r.mode.armenian,fast:r.fasting&&r.fasting.status,fastName:r.fasting&&r.fasting.name,eo:r.easterOffset,
    ck:(r.commemorations||[]).map(c=>c.kind+':'+c.role),cat:categoryOf((r.commemorations||[]).map(c=>c.bookHeadingArmenian),(r.hymns||[]).map(h=>({incipit:h.incipit,type:h.type}))).primary,main:(r.commemorations||[])[0]&&(r.commemorations[0].armenian),
    named:(r.hymns||[]).map(h=>h.type+'|'+h.mode+'|'+h.incipit),
    tags:Object.entries(o.parts).map(([p,t])=>({part:p,kind:t.kind,mode:t.mode,series:t.series_no,incipit:t.incipit_text,status:(t.resolution||{}).status,hymnId:(t.resolution||{}).hymn_id,page:(t.resolution||{}).page,cands:((t.resolution||{}).candidates||[]).map(c=>c.hymn_id)}))};
}
fs.writeFileSync('/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/audit/f10_features.json',JSON.stringify(out));
console.log(Object.keys(out).length);
const names=new Set(Object.values(out).map(x=>x.fastName));console.log([...names]);
