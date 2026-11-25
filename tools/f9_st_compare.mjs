// F9: compare cached sacredtradition.am Matins pages (output/reference/sacredtradition_cache/f9/*_110401.html) with the engine's Orhnutyun. NO network access here.
import fs from 'node:fs';
import { createCalendar } from '../engine/calendar.mjs';
import { armKey, lev } from '../engine/hymns.mjs';
const root=new URL('file:///Users/frharoutiun/Documents/Church/Coding/07%20-%20Liturgical%20Calendar%20Site/');
const cal=await createCalendar({baseUrl:new URL('engine/',root).href,dataUrl:new URL('data/calendar/',root).href});
const dir='/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/reference/sacredtradition_cache/f9/';
for (const f of fs.readdirSync(dir).filter(x=>x.endsWith('_110401.html')).sort()) {
  const ymd=f.slice(0,8), iso=`${ymd.slice(0,4)}-${ymd.slice(4,6)}-${ymd.slice(6,8)}`;
  let t=fs.readFileSync(dir+f,'utf8').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,'').replace(/<[^>]+>/g,'\n').replace(/&#?\w+;/g,' ');
  const L=t.split('\n').map(s=>s.trim()).filter(Boolean); const i=L.findIndex(l=>/ՇԱՐԱԿԱՆ (ՕՐՀՆՈՒԹԵԱՆ|ԱՊԱՇԽԱՐՈՒԹԵԱՆ)/.test(l));
  const first=i>=0?L[i+1]:'(none)'; const r=cal.resolveDay(iso); const o=r.canon.parts.find(p=>p.part==='orhnutyun');
  const e=o.hymns[0]; const a=armKey(first).slice(0,14), b=armKey(e?e.incipit:'').slice(0,14);
  const m=e&&lev(a.slice(0,10),b.slice(0,10),3)<=3;
  console.log(iso,r.weekday,r.mode.armenian,'| ST title:',first.slice(0,60),'| engine:',(e?e.incipit:'').slice(0,34),'p'+(e&&e.page),o.source,'');
}
