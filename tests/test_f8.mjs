// F8: page-number fixes found by the game spot-check (Jashots chains by start verse, book-name aliases, Orhnutyun tone set instead of the p6 table).
import { createCalendar, normBook } from '../engine/calendar.mjs';
import assert from 'node:assert/strict';
const root = new URL('../', import.meta.url);
const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const pagesOf = (r, cit) => { const x = r.readings.find((q) => q.citationEn.replace(/[–-]/g, '-') === cit); return x && x.jashots ? x.jashots.chains.flatMap((c) => c.pdf_pages) : null; };

ok(normBook('Wisdom of Solomon') === 'wisdom' && normBook('Song of Songs') === 'song of solomon' && normBook('II Corinthians') === '2 corinthians', 'book aliases');
{ const r = cal.resolveDay('2026-11-24');
  ok((pagesOf(r, 'Luke 6:13-20') || []).includes(755) && !(pagesOf(r, 'Luke 6:13-20') || []).includes(112), 'Luke 6:13-20 is at Jashots p755, not the Lent Gospel p112');
  ok((pagesOf(r, 'Wisdom 9:9-12') || []).includes(755), 'Wisdom 9:9-12 found (engine name Wisdom of Solomon)'); }
{ const r = cal.resolveDay('2026-11-29'); ok((pagesOf(r, 'Isaiah 36:22-37:11') || []).includes(760), 'Isaiah 36:22-37:11 at p760 (reviewed chain citation fix)');
  const o = r.canon.parts.find((p) => p.part === 'orhnutyun');
  ok(o.source === 'generic_tone_set' && o.hymns.length > 5 && o.hymns.every((h) => h.page >= 210 && h.page <= 226), 'Sunday Orhnutyun = the tone set of pp.210-226, not the p6 table of openings');
  ok(o.needsReview === true && /pp\.210-226/.test(o.note), 'labelled generic and for review'); }
// no chain page whose first verse differs from the cited first verse when a chain starting at the cited verse exists (audit script: tools/chain_rechain_log.json lists the 13 changes)
{ let total = 0, nopage = 0; for (let i = 0; i < 366; i++) { const iso = new Date(Date.UTC(2028, 0, 1 + i)).toISOString().slice(0, 10); for (const x of cal.resolveDay(iso).readings) { total++; if (!(x.jashots && x.jashots.chains.length)) nopage++; } }
  ok(total > 800 && nopage / total < 0.02, `readings without a Jashots page 2028: ${nopage}/${total}`); }
console.log(`test_f8: ${n} assertions ok`);
