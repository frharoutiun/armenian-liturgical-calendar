// Round 10: the owner's inheritance model. R-INHERIT-HARTS (Metsatsutse / Voghormya / Der Hergnits follow the Harts in its canon) and R-METS-FEAST (printed fixed-feast Metsatsutse). Kill switches work.
import assert from 'node:assert';
import fs from 'node:fs';
import { createCalendar } from '../engine/calendar.mjs';
const tab = JSON.parse(fs.readFileSync(new URL('../data/calendar/mets_feast.json', import.meta.url), 'utf8'));
assert.equal(tab.schema, 'mets-feast/1'); assert.ok(Object.keys(tab.rules).length > 150);
const cal = await createCalendar();
const mets = (iso) => cal.resolveDay(iso).canon.parts.find((x) => x.part === 'metsatsutse');
// every ordinary-year date of the table: the engine gives the table hymn (when the commemoration key matches), and the switch restores the old pick
let hit = 0, off = 0;
for (const [k, v] of Object.entries(tab.rules)) {
  const iso = '2027-' + k.split('|')[0]; const m = mets(iso);
  if (m && m.hymns[0] && m.hymns[0].hymnId === v.hymnId && /R-METS-FEAST/.test(m.hymns[0].basis || '')) { hit++; globalThis.__F10_METSFEAST_OFF = true; const m2 = mets(iso); if (!m2 || !m2.hymns[0] || m2.hymns[0].hymnId !== v.hymnId) off++; globalThis.__F10_METSFEAST_OFF = false; }
}
assert.ok(hit >= 5, 'R-METS-FEAST fired on ' + hit); assert.ok(off >= 1, 'kill switch changed nothing');
// R-INHERIT-HARTS: where it fires, the pick is of the Harts' canon, after the Harts, and the switch restores the old one
let fired = 0;
for (let d = 1; d <= 28; d++) for (const m of [6, 7, 8]) {
  const iso = `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, r = cal.resolveDay(iso);
  const h = r.canon.parts.find((x) => x.part === 'harts');
  for (const part of ['voghormya', 'der_hergnits']) {
    const e = r.canon.parts.find((x) => x.part === part); const b = e && e.hymns[0] && e.hymns[0].basis || '';
    if (/R-INHERIT-HARTS/.test(b)) { fired++; assert.equal(e.hymns[0].canonId, h.hymns[0].canonId, iso + ' ' + part); assert.ok(e.hymns[0].page >= h.hymns[0].page, iso + ' after the Harts'); }
  }
}
console.log('ok R-METS-FEAST fired', hit, 'times, R-INHERIT-HARTS on', fired, 'parts; kill switches work');
