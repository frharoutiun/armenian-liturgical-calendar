// Round 12: R-SITUATION-CONSENSUS (data/calendar/situation_sets.json) and its kill switches.
import assert from 'node:assert';
import fs from 'node:fs';
import { createCalendar } from '../engine/calendar.mjs';
const tab = JSON.parse(fs.readFileSync(new URL('../data/calendar/situation_sets.json', import.meta.url), 'utf8'));
assert.equal(tab.schema, 'situation-sets/1');
for (const p of ['orhnutyun', 'harts', 'jashoo', 'hampartsi', 'mankunk']) assert.ok(Object.keys(tab.rules[p]).length > 40, p);
assert.ok(Object.values(tab.rules).every((r) => Object.entries(r).every(([k, x]) => x.support >= (k.startsWith('wn:') ? 2 : 3) && x.support <= x.of + 8)), 'every rule rests on >= 3 directory years (the winter-run keys of round 13 on >= 2: the run is fixed, the place within a mode is edition-dependent)');
const cal = await createCalendar();
const first = (iso, part) => { const e = cal.resolveDay(iso).canon.parts.find((x) => x.part === part); return e && e.hymns[0] && e.hymns[0]; };
// every Easter-offset rule fires on the day of a plain year with that offset (2027: Easter Apr 4) unless another rule keeps the part empty
let hit = 0, tried = 0, agree = 0;
const byOff = new Map(); for (let i = 0; i < 365; i++) { const d = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10); const r = cal.resolveDay(d); if (r.easterOffset != null) byOff.set(r.easterOffset, d); }
for (const part of ['orhnutyun', 'hampartsi', 'jashoo']) for (const [k, v] of Object.entries(tab.rules[part])) {
  if (!k.startsWith('eo:') || tried > 60) continue; tried++;
  const iso = byOff.get(Number(k.slice(3))); if (!iso) continue; const h = first(iso, part);
  if (h && h.hymnId === v.hymnId) { agree++; if (/R-SITUATION-CONSENSUS/.test(h.basis || '')) hit++; }
}
assert.ok(hit >= 10 && agree >= 0.8 * tried, 'the engine gives the consensus hymn on ' + agree + ' of ' + tried + ' (' + hit + ' by the rule)');
// kill switches
const one = Object.entries(tab.rules.orhnutyun).find(([k]) => k === 'eo:-45') || Object.entries(tab.rules.orhnutyun).find(([k]) => k.startsWith('eo:-4'));
const iso = byOff.get(Number(one[0].slice(3)));
assert.equal(first(iso, 'orhnutyun').hymnId, one[1].hymnId);
globalThis.__F10_SITSET_ORHNUTYUN_OFF = true; assert.ok(!/R-SITUATION-CONSENSUS/.test(first(iso, 'orhnutyun').basis || '')); globalThis.__F10_SITSET_ORHNUTYUN_OFF = false;
globalThis.__F10_SITSET_OFF = true; assert.ok(!/R-SITUATION-CONSENSUS/.test(first(iso, 'orhnutyun').basis || '')); globalThis.__F10_SITSET_OFF = false;
// a Jashoo / Hampartsi / Mankunk the Tonatsoyts names is never replaced
for (let i = 0; i < 120; i++) { const d = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10), r = cal.resolveDay(d);
  for (const p of r.canon.parts) if (['jashoo', 'hampartsi', 'mankunk'].includes(p.part) && p.source === 'rubric') assert.ok(!/R-SITUATION-CONSENSUS/.test((p.hymns[0] && p.hymns[0].basis) || ''), d + ' ' + p.part); }
console.log('ok R-SITUATION-CONSENSUS: rules fire on', hit, 'of', tried, 'offset days; kill switches; named parts untouched');
